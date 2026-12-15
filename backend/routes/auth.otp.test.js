import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import test from "node:test";
import app from "../app.js";

process.env.JWT_SECRET = "test-only-secret-that-is-long-enough-for-jwt-signing";
process.env.MSG_91_AUTH_KEY = "test-msg91-auth-key";
const localFetch = globalThis.fetch;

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

function providerResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(data)
  };
}

function mockMsg91(t, handler) {
  return t.mock.method(globalThis, "fetch", async (url, options) => {
    if (String(url).startsWith("https://api.msg91.com/")) {
      return handler(url, options);
    }
    return localFetch(url, options);
  });
}

test("send and verify OTP keeps the provider key server-side and signs the verified phone", async (t) => {
  const providerCalls = [];
  mockMsg91(t, async (url, options) => {
    providerCalls.push({ url, options, body: JSON.parse(options.body) });
    return providerResponse({ type: "success", message: "msg91-request-123" });
  });

  await withServer(async (baseUrl) => {
    const sent = await fetch(`${baseUrl}/api/auth/send-otp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phoneNumber: "+919876543210", widgetId: "public-widget-id" })
    });
    assert.equal(sent.status, 200);
    assert.match(sent.headers.get("set-cookie"), /HttpOnly/i);
    const challengeCookie = sent.headers.get("set-cookie").split(";")[0];

    const limited = await fetch(`${baseUrl}/api/auth/send-otp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phoneNumber: "+919876543210", widgetId: "public-widget-id" })
    });
    assert.equal(limited.status, 429);

    const verified = await fetch(`${baseUrl}/api/auth/verify-otp`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: challengeCookie },
      body: JSON.stringify({ otp: "0123" })
    });
    assert.equal(verified.status, 200);
    assert.equal((await verified.json()).phoneNumber, "+919876543210");

    const verifiedToken = verified.headers.get("set-cookie").split(";")[0].split("=")[1];
    const payload = jwt.verify(verifiedToken, process.env.JWT_SECRET);
    assert.equal(payload.purpose, "signup-otp-verified");
    assert.equal(payload.phoneNumber, "+919876543210");
    assert.equal(providerCalls.length, 2);
    assert.equal(providerCalls[0].url, "https://api.msg91.com/api/v5/widget/sendOtp");
    assert.equal(providerCalls[0].options.headers.authkey, process.env.MSG_91_AUTH_KEY);
    assert.deepEqual(providerCalls[0].body, {
      widgetId: "public-widget-id",
      identifier: "919876543210"
    });
    assert.deepEqual(providerCalls[1].body, {
      widgetId: "public-widget-id",
      reqId: "msg91-request-123",
      otp: "0123"
    });
  });
});

test("invalid OTP format is rejected without contacting MSG91", async (t) => {
  let providerCalls = 0;
  mockMsg91(t, async () => {
    providerCalls += 1;
    throw new Error("MSG91 must not be called for malformed OTP input.");
  });

  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/verify-otp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ otp: "123" })
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, "invalid_otp");
    assert.equal(providerCalls, 0);
  });
});

test("MSG91 send failures are reported and do not leave the phone rate-limited", async (t) => {
  let callCount = 0;
  mockMsg91(t, async () => {
    callCount += 1;
    return callCount === 1
      ? providerResponse({ type: "error", message: "Invalid widget" })
      : providerResponse({ type: "success", reqId: "msg91-request-456" });
  });

  await withServer(async (baseUrl) => {
    const send = () => fetch(`${baseUrl}/api/auth/send-otp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phoneNumber: "+919876543211", widgetId: "public-widget-id" })
    });
    const failed = await send();
    assert.equal(failed.status, 502);
    assert.equal((await failed.json()).code, "otp_send_failed");
    const retried = await send();
    assert.equal(retried.status, 200);
    assert.equal(callCount, 2);
  });
});

test("MSG91 rejection during verification leaves phone unverified", async (t) => {
  let callCount = 0;
  mockMsg91(t, async () => {
    callCount += 1;
    return callCount === 1
      ? providerResponse({ type: "success", reqId: "msg91-request-789" })
      : providerResponse({ type: "error", message: "Invalid OTP" });
  });

  await withServer(async (baseUrl) => {
    const sent = await fetch(`${baseUrl}/api/auth/send-otp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phoneNumber: "+919876543212", widgetId: "public-widget-id" })
    });
    const cookie = sent.headers.get("set-cookie").split(";")[0];
    const response = await fetch(`${baseUrl}/api/auth/verify-otp`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ otp: "1234" })
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, "invalid_otp");
    assert.equal(response.headers.get("set-cookie"), null);
  });
});
