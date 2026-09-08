import assert from "node:assert/strict";
import { before, after, beforeEach, test } from "node:test";
import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { validateEnvironment } from "../libs/production-config.js";

process.env.JWT_SECRET = "account-test-secret";
process.env.ARCJET_KEY = "ajkey_test";
let User, aj, server, base, user;
const originals = {};
const id = "507f1f77bcf86cd799439011";
const response = () => ({ statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });
before(async () => {
  ({ default: User } = await import("../models/user.js"));
  ({ default: aj } = await import("../libs/abuse-protection.js"));
  const { default: routes } = await import("../routes/user.js");
  for (const name of ["findById", "findOne", "findOneAndUpdate", "updateOne"]) originals[name] = User[name];
  originals.protect = aj.protect;
  aj.protect = async () => ({ isDenied: () => false, isErrored: () => false });
  User.findById = (userId) => {
    const result = userId === id ? user : null;
    return { then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); }, select: async () => result };
  };
  User.updateOne = async (filter, update) => {
    if (filter._id !== id || filter.password !== user.password) return { modifiedCount: 0 };
    user.password = update.$set.password;
    user.tokenVersion += update.$inc.tokenVersion;
    for (const key of Object.keys(update.$unset)) delete user[key];
    return { modifiedCount: 1 };
  };
  const app = express(); app.use(express.json()); app.use("/user", routes);
  await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(async () => {
  user = { _id: id, name: "Test User", email: "user@example.com", password: await bcrypt.hash("old-password", 4), tokenVersion: 0, isEmailVerified: true, resetPasswordToken: "pending-reset", async save() {}, async updateOne(update) { this.tokenVersion += update.$inc.tokenVersion; } };
  delete process.env.REQUIRE_EMAIL_VERIFICATION;
});
after(async () => {
  for (const name of ["findById", "findOne", "findOneAndUpdate", "updateOne"]) User[name] = originals[name];
  aj.protect = originals.protect;
  delete process.env.REQUIRE_EMAIL_VERIFICATION;
  await new Promise((resolve) => server.close(resolve));
});
async function request(method, path, body, token = jwt.sign({ userId: id, tokenVersion: 0 }, process.env.JWT_SECRET)) {
  const result = await fetch(`${base}${path}`, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: result.status, body: await result.json() };
}
test("profile API authenticates, validates, and refuses email or identity injection", async () => {
  assert.equal((await request("PUT", "/user/profile", { name: "Valid" }, null)).status, 401);
  for (const body of [{ name: " " }, { email: "new@example.com" }, { name: "Good", _id: "someone-else" }, { name: "Good", isEmailVerified: true }, { profilePicture: "not a URL" }, { profilePicture: "http://example.com/avatar.png" }]) {
    assert.equal((await request("PUT", "/user/profile", body)).status, 400);
  }
  const result = await request("PUT", "/user/profile", { name: "  Updated Name  " });
  assert.equal(result.status, 200); assert.equal(result.body.user.name, "Updated Name");
  assert.equal(result.body.user.email, "user@example.com");
  for (const field of ["password", "resetPasswordToken", "tokenVersion"]) assert.equal(field in result.body.user, false);
});
test("password change requires current password and invalidates old JWT and reset token", async () => {
  assert.equal((await request("POST", "/user/change-password", { currentPassword: "wrong", newPassword: "new-password" })).status, 400);
  assert.equal(user.tokenVersion, 0);
  assert.equal((await request("POST", "/user/change-password", { currentPassword: "old-password", newPassword: "new-password" })).status, 200);
  assert.equal(await bcrypt.compare("new-password", user.password), true);
  assert.equal(user.resetPasswordToken, undefined);
  assert.equal((await request("GET", "/user/profile")).status, 401);
});
test("password validation rejects oversized UTF-8 passwords and unchanged passwords", async () => {
  for (const password of ["short", "old-password", "界".repeat(30)]) {
    assert.equal((await request("POST", "/user/change-password", { currentPassword: "old-password", newPassword: password })).status, 400);
  }
});
test("verification enforcement also rejects pre-existing sessions", async () => {
  process.env.REQUIRE_EMAIL_VERIFICATION = "true";
  user.isEmailVerified = false;
  assert.equal((await request("GET", "/user/profile")).status, 401);
});
test("verification and reset consume hashed unexpired tokens atomically and reject reuse", async () => {
  const { verifyEmail, resetPassword } = await import("../controllers/auth-controller.js");
  for (const [handler, key, expiry] of [[verifyEmail, "verificationToken", "verificationTokenExpires"], [resetPassword, "resetPasswordToken", "resetPasswordExpires"]]) {
    let consumed = false;
    User.findOne = async () => consumed ? null : user;
    User.findOneAndUpdate = async (filter, update) => {
      assert.equal(filter[key], crypto.createHash("sha256").update("a".repeat(64)).digest("hex"));
      assert.ok(filter[expiry].$gt instanceof Date);
      assert.equal(update.$unset[key], 1);
      if (key === "resetPasswordToken") assert.equal(update.$inc.tokenVersion, 1);
      if (consumed) return null;
      consumed = true; return user;
    };
    const req = { body: { token: "a".repeat(64), newPassword: "new-password" } };
    const first = response(); await handler(req, first); assert.equal(first.statusCode, 200);
    const second = response(); await handler(req, second); assert.equal(second.statusCode, 400);
  }
});
test("production config requires secure URL, sender, secrets and email delivery config", () => {
  const valid = { NODE_ENV: "production", MONGODB_URI: "mongodb://db/flowdesk", JWT_SECRET: "x".repeat(40), FRONTEND_URL: "https://app.example.com", REMINDER_TRIGGER_SECRET: "a".repeat(64), RESEND_API: "configured", EMAIL_FROM: "FlowDesk <mail@example.com>" };
  assert.doesNotThrow(() => validateEnvironment(valid));
  for (const override of [{ FRONTEND_URL: "http://app.example.com" }, { EMAIL_FROM: "onboarding@resend.dev" }, { JWT_SECRET: "short" }, { RESEND_API: "" }, { REMINDER_TRIGGER_SECRET: "" }, { REMINDER_TRIGGER_SECRET: "short" }, { JWT_SECRET: "a".repeat(64) }]) {
    assert.throws(() => validateEnvironment({ ...valid, ...override }));
  }
});


test("server logout revokes the bearer token", async () => {
  assert.equal((await request("POST", "/user/logout", {})).status, 200);
  assert.equal((await request("GET", "/user/profile")).status, 401);
});
