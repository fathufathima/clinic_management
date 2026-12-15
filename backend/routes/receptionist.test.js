import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import test from "node:test";
import app from "../app.js";
import User from "../models/User.js";

process.env.JWT_SECRET = "test-only-secret-that-is-long-enough-for-jwt-signing";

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

test("receptionist provisions a doctor with a one-time temporary password", async (t) => {
  const receptionist = {
    id: "64b000000000000000000010",
    role: "receptionist",
    tokenVersion: 0,
    mustChangePassword: false
  };
  let savedDoctor;
  t.mock.method(User, "findById", async () => receptionist);
  t.mock.method(User, "create", async (values) => {
    savedDoctor = values;
    return {
      id: "64b000000000000000000011",
      ...values
    };
  });
  const token = jwt.sign(
    { role: receptionist.role, tokenVersion: 0 },
    process.env.JWT_SECRET,
    { subject: receptionist.id }
  );

  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/receptionist/doctors`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        name: "Dr Care",
        email: "doctor@example.com",
        specialty: "Cardiology"
      })
    });

    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.doctor.email, "doctor@example.com");
    assert.equal(body.doctor.specialty, "Cardiology");
    assert.equal(typeof body.temporaryPassword, "string");
    assert.equal(savedDoctor.role, "doctor");
    assert.equal(savedDoctor.mustChangePassword, true);
    assert.equal(await bcrypt.compare(body.temporaryPassword, savedDoctor.passwordHash), true);
    assert.notEqual(savedDoctor.passwordHash, body.temporaryPassword);
  });
});
