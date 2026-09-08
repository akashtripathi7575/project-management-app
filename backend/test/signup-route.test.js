import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import User from "../models/user.js";
import authRoutes from "../routes/auth.js";

test("signup route reaches registration and creates an unverified account", async () => {
  // No external email service is called from this regression test.
  delete process.env.RESEND_API;
  const originalFind = User.findOne, originalCreate = User.create;
  let created;
  User.findOne = async () => null;
  User.create = async (data) => { created = data; return data; };
  const app = express(); app.use(express.json()); app.use("/auth", authRoutes);
  let server;
  try {
    await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
    const response = await fetch(`http://127.0.0.1:${server.address().port}/auth/register`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Signup test", email: "signup@example.com", password: "signup-test-password" }),
    });
    assert.equal(response.status, 201);
    assert.equal(created.email, "signup@example.com");
    assert.notEqual(created.password, "signup-test-password");
    assert.match(created.verificationToken, /^[a-f0-9]{64}$/);
    assert.equal(created.isEmailVerified, undefined);
  } finally {
    User.findOne = originalFind; User.create = originalCreate;
    if (server) await new Promise((resolve) => server.close(resolve));
  }
});
