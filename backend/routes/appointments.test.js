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

test("booking atomically claims only an available slot and rejects a second booking", async (t) => {
  const patient = {
    id: "64b000000000000000000020",
    role: "patient",
    tokenVersion: 0,
    mustChangePassword: false
  };
  let bookingAttempts = 0;
  t.mock.method(User, "findById", async () => patient);
  t.mock.method(Appointment, "findOneAndUpdate", (filter, update) => {
    assert.equal(filter.status, "available");
    assert.equal(update.$set.patient, patient.id);
    bookingAttempts += 1;
    return {
      populate: async () => bookingAttempts === 1 ? { id: "64b000000000000000000021", status: "booked" } : null
    };
  });
  const token = jwt.sign(
    { role: patient.role, tokenVersion: 0 },
    process.env.JWT_SECRET,
    { subject: patient.id }
  );

  await withServer(async (baseUrl) => {
    const book = () => fetch(`${baseUrl}/api/appointments/64b000000000000000000021`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` }
    });
    const first = await book();
    assert.equal(first.status, 201);
    const second = await book();
    assert.equal(second.status, 409);
    assert.equal((await second.json()).code, "slot_unavailable");
  });
});
