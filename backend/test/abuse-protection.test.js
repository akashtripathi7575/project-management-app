import assert from "node:assert/strict";
import { test } from "node:test";
import { clientKey, createAbuseProtection } from "../libs/abuse-protection.js";

test("client identity ignores spoofed headers locally and groups IPv6 subnets", () => {
  assert.equal(clientKey({ socket: { remoteAddress: "127.0.0.1" }, headers: { "true-client-ip": "8.8.8.8" } }, false), "127.0.0.1");
  assert.equal(clientKey({ headers: { "true-client-ip": "8.8.8.8" } }, true), "8.8.8.8");
  assert.throws(() => clientKey({ headers: { "x-forwarded-for": "8.8.8.8" } }, true));
  assert.equal(clientKey({ socket: { remoteAddress: "2001:4860::1" } }, false), clientKey({ socket: { remoteAddress: "2001:4860::2" } }, false));
});
test("local protection rate-limits email sends without external credentials", async () => {
  const protection = createAbuseProtection();
  const req = { path: "/register", socket: { remoteAddress: "127.0.0.1" } };
  for (let i = 0; i < 5; i++) assert.equal((await protection.protect(req, { email: "user@example.com" })).isDenied(), false);
  assert.equal((await protection.protect(req, { email: " USER@example.com " })).isDenied(), true);
});
test("local protection limits IP abuse and fails closed on missing client identity", async () => {
  const protection = createAbuseProtection();
  for (let i = 0; i < 30; i++) assert.equal((await protection.protect({ socket: { remoteAddress: "127.0.0.2" } })).isDenied(), false);
  assert.equal((await protection.protect({ socket: { remoteAddress: "127.0.0.2" } })).isDenied(), true);
  assert.equal((await protection.protect({})).isErrored(), true);
});
