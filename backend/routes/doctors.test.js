import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import test from "node:test";
import app from "../app.js";
import Appointment from "../models/Appointment.js";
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

function session(user) {
  return jwt.sign(
    { role: user.role, tokenVersion: 0 },
    process.env.JWT_SECRET,
    { subject: user.id }
  );
}

test("patient can filter doctors by specialty and view open slots", async (t) => {
  const patient = {
    id: "64b000000000000000000030",
    role: "patient",
    tokenVersion: 0,
    mustChangePassword: false
  };
  const doctorId = "64b000000000000000000031";
  const startAt = new Date(Date.now() + 60 * 60 * 1000);
  const slot = {
    _id: "64b000000000000000000032",
    startAt,
    endAt: new Date(startAt.getTime() + 30 * 60 * 1000),
    status: "available"
  };
  t.mock.method(User, "findById", async () => patient);
  t.mock.method(User, "find", () => ({
    select: () => ({
      sort: () => ({
        lean: async () => [{ _id: { toString: () => doctorId }, name: "Dr Care", specialty: "Cardiology" }]
      })
    })
  }));
  t.mock.method(User, "findOne", () => ({
    select: async () => ({ id: doctorId })
  }));
  t.mock.method(Appointment, "find", () => ({
    sort: () => ({ lean: async () => [slot] })
  }));

  await withServer(async (baseUrl) => {
    const headers = { authorization: `Bearer ${session(patient)}` };
    const doctors = await fetch(`${baseUrl}/api/doctors?specialty=Cardiology`, { headers });
    assert.equal(doctors.status, 200);
    assert.equal((await doctors.json()).doctors[0].specialty, "Cardiology");

    const availability = await fetch(`${baseUrl}/api/doctors/${doctorId}/availability`, { headers });
    assert.equal(availability.status, 200);
    const { slots } = await availability.json();
    assert.equal(slots[0].id, slot._id);
    assert.equal(new Date(slots[0].endAt) - new Date(slots[0].startAt), 30 * 60 * 1000);
  });
});

test("doctor can create only future availability slots", async (t) => {
  const doctor = {
    id: "64b000000000000000000040",
    role: "doctor",
    tokenVersion: 0,
    mustChangePassword: false
  };
  let createdSlot;
  t.mock.method(User, "findById", async () => doctor);
  t.mock.method(Appointment, "exists", async () => null);
  t.mock.method(Appointment, "create", async (values) => {
    createdSlot = { id: "64b000000000000000000041", ...values };
    return createdSlot;
  });
  const startAt = new Date(Date.now() + 60 * 60 * 1000);

  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/doctors/me/availability`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${session(doctor)}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({ startAt: startAt.toISOString() })
    });
    assert.equal(response.status, 201);
    assert.equal(createdSlot.status, "available");
    assert.equal(createdSlot.endAt.getTime() - createdSlot.startAt.getTime(), 30 * 60 * 1000);
  });
});

test("doctor cannot add availability that overlaps an existing slot", async (t) => {
  const doctor = {
    id: "64b000000000000000000050",
    role: "doctor",
    tokenVersion: 0,
    mustChangePassword: false
  };
  const createSlot = t.mock.method(Appointment, "create", async () => {
    throw new Error("Overlapping availability must not be created.");
  });
  t.mock.method(User, "findById", async () => doctor);
  t.mock.method(Appointment, "exists", async () => ({ _id: "existing-slot" }));
  const startAt = new Date(Date.now() + 60 * 60 * 1000);

  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/doctors/me/availability`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${session(doctor)}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({ startAt: startAt.toISOString() })
    });
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, "availability_overlaps");
    assert.equal(createSlot.mock.callCount(), 0);
  });
});
