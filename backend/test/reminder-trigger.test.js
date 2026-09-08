import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import express from "express";
import { createReminderRouter } from "../routes/internal-reminders.js";

const key = "b".repeat(64);
let server, base, calls = 0, fail = false, release;
before(async () => {
  const app = express(); app.use(express.json());
  app.use(createReminderRouter({ secret: () => key, run: async ({ dryRun }) => {
    calls++;
    if (fail) throw new Error("Test failure");
    if (release === "wait") await new Promise((resolve) => { release = resolve; });
    return { tasksScanned: 1, notificationsCreated: dryRun ? 0 : 1, dryRun };
  } }));
  await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
  base = `http://127.0.0.1:${server.address().port}/reminders`;
});
after(async () => { await new Promise((resolve) => server.close(resolve)); });
const request = (body = {}, authorization = `Bearer ${key}`, method = "POST") => fetch(base, {
  method, headers: { "Content-Type": "application/json", Authorization: authorization },
  ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
});
test("reminder trigger hides itself from unauthorized and wrong-method requests", async () => {
  for (const token of ["", "Bearer wrong", `Bearer ${key}extra`]) assert.equal((await request({}, token)).status, 404);
  assert.equal((await request({}, `Bearer ${key}`, "GET")).status, 404); assert.equal(calls, 0);
});
test("trigger validates payload and forwards dry-run without changing its meaning", async () => {
  assert.equal((await request({ dryRun: "false" })).status, 400);
  assert.equal((await request({ hours: 1 })).status, 400);
  const result = await request({ dryRun: true }); assert.equal(result.status, 200);
  assert.equal((await result.json()).notificationsCreated, 0);
});
test("trigger blocks overlap, then releases its lock even after failure", async () => {
  release = "wait";
  const first = request();
  while (typeof release !== "function") await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal((await request()).status, 409);
  release(); release = null; assert.equal((await first).status, 200);
  fail = true; assert.equal((await request()).status, 503);
  fail = false; assert.equal((await request()).status, 200);
});
