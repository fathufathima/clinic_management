import assert from "node:assert/strict";
import test from "node:test";
import { authenticate, authorizeRoles } from "./auth.js";

function response() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test("authentication rejects requests without a session token", async () => {
  const res = response();
  let continued = false;
  await authenticate({ cookies: {}, get: () => undefined }, res, () => { continued = true; });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.code, "unauthorized");
  assert.equal(continued, false);
});

test("role authorization denies cross-role dashboard access", () => {
  const res = response();
  let continued = false;
  authorizeRoles("doctor")({ user: { role: "patient" } }, res, () => { continued = true; });

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.code, "forbidden");
  assert.equal(continued, false);
});

test("role authorization allows the account's own portal", () => {
  const res = response();
  let continued = false;
  authorizeRoles("patient")({ user: { role: "patient" } }, res, () => { continued = true; });

  assert.equal(res.statusCode, null);
  assert.equal(continued, true);
});
