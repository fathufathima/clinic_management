import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import test from "node:test";
import app from "../app.js";
import User from "../models/User.js";

process.env.JWT_SECRET = "test-only-secret-that-is-long-enough-for-jwt-signing";

const verifiedPhone = "+919876543210";

async function withServer(run) {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const address = server.address();
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

function verifiedOtpCookie(phoneNumber = verifiedPhone) {
  const token = jwt.sign(
    { purpose: "signup-otp-verified", phoneNumber },
    process.env.JWT_SECRET,
    { expiresIn: "10m" }
  );
  return `carehub_signup_otp=${token}`;
}

function mockAccount(t, account) {
  t.mock.method(User, "findOne", () => ({ select: async () => account }));
}

test("login issues an HTTP-only JWT cookie and portal APIs enforce the signed-in role", async (t) => {
  const account = {
    id: "64b000000000000000000001",
    name: "Dr Care",
    email: "doctor@example.com",
    role: "doctor",
    tokenVersion: 0,
    passwordHash: await bcrypt.hash("secure-password-123", 4)
  };
  mockAccount(t, account);
  t.mock.method(User, "findById", async () => account);

  await withServer(async (baseUrl) => {
    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: account.email, password: "secure-password-123", role: "doctor" })
    });
    assert.equal(login.status, 200);
    const setCookie = login.headers.get("set-cookie");
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
    const cookie = setCookie.split(";")[0];
    assert.equal("token" in await login.json(), false);

    const portal = await fetch(`${baseUrl}/api/portal/doctor`, { headers: { cookie } });
    assert.equal(portal.status, 200);

    const otherPortal = await fetch(`${baseUrl}/api/portal/patient`, { headers: { cookie } });
    assert.equal(otherPortal.status, 403);
    assert.equal((await otherPortal.json()).code, "forbidden");
  });
});

test("login rejects invalid passwords", async (t) => {
  const account = {
    id: "64b000000000000000000002",
    name: "Doctor Account",
    email: "doctor-account@example.com",
    role: "doctor",
    tokenVersion: 0,
    passwordHash: await bcrypt.hash("secure-password-123", 4)
  };
  mockAccount(t, account);

  await withServer(async (baseUrl) => {
    const invalid = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: account.email, password: "wrong-password", role: "doctor" })
    });
    assert.equal(invalid.status, 401);
    assert.equal((await invalid.json()).code, "invalid_credentials");
  });
});

test("receptionist registration is active and hashes its password", async (t) => {
  const created = {
    id: "64b000000000000000000003",
    name: "New Receptionist",
    email: "reception@example.com",
    role: "receptionist",
    phoneNumber: verifiedPhone
  };
  let savedUser;
  t.mock.method(User, "create", async (values) => {
    savedUser = values;
    return { ...created, ...values };
  });

  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: verifiedOtpCookie() },
      body: JSON.stringify({
        name: created.name,
        email: created.email,
        phoneNumber: created.phoneNumber,
        password: "secure-password-123",
        role: "receptionist"
      })
    });
    assert.equal(response.status, 201);
    assert.equal(savedUser.role, "receptionist");
    assert.equal(savedUser.phoneNumber, verifiedPhone);
    assert.equal(savedUser.mustChangePassword, undefined);
    assert.notEqual(savedUser.passwordHash, "secure-password-123");
    assert.equal((await response.json()).user.mustChangePassword, false);
  });
});

test("registration rejects a phone number without a verified OTP cookie", async (t) => {
  const createUser = t.mock.method(User, "create", async () => {
    throw new Error("Unverified registration must not create a user.");
  });

  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Unverified Patient",
        email: "unverified@example.com",
        phoneNumber: verifiedPhone,
        password: "secure-password-123",
        role: "patient"
      })
    });
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, "phone_verification_required");
    assert.equal(createUser.mock.callCount(), 0);
  });
});

test("doctor accounts cannot self-register", async (t) => {
  const createUser = t.mock.method(User, "create", async () => {
    throw new Error("Doctor self-registration must not create a user.");
  });
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Doctor",
        email: "doctor@example.com",
        password: "secure-password-123",
        role: "doctor"
      })
    });
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, "doctor_provisioned_by_receptionist");
    assert.equal(createUser.mock.callCount(), 0);
  });
});

test("temporary doctor passwords must be changed before accessing portal APIs", async (t) => {
  const account = {
    id: "64b000000000000000000006",
    name: "New Doctor",
    email: "new-doctor@example.com",
    role: "doctor",
    specialty: "Cardiology",
    mustChangePassword: true,
    tokenVersion: 0,
    passwordHash: await bcrypt.hash("temporary-password-123", 4),
    save: async () => {}
  };
  mockAccount(t, account);
  t.mock.method(User, "findById", async () => account);

  await withServer(async (baseUrl) => {
    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: account.email, password: "temporary-password-123", role: "doctor" })
    });
    assert.equal(login.status, 200);
    assert.equal((await login.json()).user.mustChangePassword, true);
    const cookie = login.headers.get("set-cookie").split(";")[0];

    const blocked = await fetch(`${baseUrl}/api/portal/doctor`, { headers: { cookie } });
    assert.equal(blocked.status, 403);
    assert.equal((await blocked.json()).code, "password_change_required");

    const changed = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ password: "new-doctor-password-456" })
    });
    assert.equal(changed.status, 200);
    assert.equal((await changed.json()).user.mustChangePassword, false);
    assert.equal(account.tokenVersion, 1);
    assert.equal(await bcrypt.compare("new-doctor-password-456", account.passwordHash), true);
  });
});

test("duplicate registration returns a conflict instead of creating another account", async (t) => {
  t.mock.method(User, "create", async () => {
    const error = new Error("duplicate key");
    error.code = 11000;
    throw error;
  });

  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: verifiedOtpCookie() },
      body: JSON.stringify({
        name: "Existing Patient",
        email: "existing@example.com",
        phoneNumber: verifiedPhone,
        password: "secure-password-123",
        role: "patient"
      })
    });
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, "duplicate_email");
  });
});

test("expired JWTs return an explicit expiration response", async () => {
  const token = jwt.sign(
    { role: "patient", tokenVersion: 0 },
    process.env.JWT_SECRET,
    { subject: "64b000000000000000000004", expiresIn: -1 }
  );

  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { authorization: `Bearer ${token}` }
    });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "token_expired");
  });
});

test("logout invalidates the previously issued JWT", async (t) => {
  const account = {
    id: "64b000000000000000000005",
    name: "Patient",
    email: "patient@example.com",
    role: "patient",
    tokenVersion: 0,
    passwordHash: await bcrypt.hash("secure-password-123", 4),
    save: async () => {}
  };
  mockAccount(t, account);
  t.mock.method(User, "findById", async () => account);

  await withServer(async (baseUrl) => {
    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: account.email, password: "secure-password-123", role: "patient" })
    });
    const cookie = login.headers.get("set-cookie").split(";")[0];
    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { cookie }
    });
    assert.equal(logout.status, 200);
    assert.equal(account.tokenVersion, 1);

    const afterLogout = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } });
    assert.equal(afterLogout.status, 401);
  });
});
