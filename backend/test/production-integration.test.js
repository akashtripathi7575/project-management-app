import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import express from "express";
import jwt from "jsonwebtoken";
import { spawn } from "node:child_process";
import User from "../models/user.js";
import Workspace from "../models/workspace.js";
import Project from "../models/project.js";
import Task from "../models/task.js";
import TaskComment from "../models/task-comment.js";
import TaskActivity from "../models/task-activity.js";
import Notification from "../models/notification.js";
import { generateDueSoonNotifications } from "../libs/due-notification-service.js";
import { cleanupExpiredTokens } from "../libs/token-cleanup.js";
import { createNotification } from "../libs/notification-service.js";

process.env.JWT_SECRET = "integration-only-secret-for-local-test";
process.env.REMINDER_TRIGGER_SECRET = "c".repeat(64);
let replica, server, base, owner, workspace, project, task;
before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 }, binary: { version: "7.0.14" } });
  await mongoose.connect(replica.getUri());
  const { default: routes } = await import("../routes/index.js");
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const app = express(); app.use(express.json()); app.use("/api-v1", routes);
  await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
  base = `http://127.0.0.1:${server.address().port}/api-v1`;
  owner = await User.create({ name: "Integration User", email: "integration@example.com", password: "test-only-hash", isEmailVerified: true });
  workspace = await Workspace.create({ name: "Integration workspace", owner: owner._id, members: [{ user: owner._id, role: "owner" }] });
  project = await Project.create({ name: "Integration project", workspace: workspace._id, createdBy: owner._id });
  task = await Task.create({ title: "Integration task", workspace: workspace._id, project: project._id, createdBy: owner._id, assignees: [owner._id], dueDate: new Date(Date.now() + 3600000) });
}, { timeout: 180000 });
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect(); if (replica) await replica.stop();
});
async function request(method, path, body) {
  const token = jwt.sign({ userId: owner._id, tokenVersion: 0 }, process.env.JWT_SECRET);
  const result = await fetch(`${base}${path}`, { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: result.status, body: await result.json() };
}
test("real unique index prevents concurrent reminder duplicates, including after user deletion", async () => {
  const dry = await generateDueSoonNotifications({ dryRun: true });
  assert.equal(dry.eligibleRecipients, 1); assert.equal(await Notification.countDocuments(), 0);
  await Promise.all([generateDueSoonNotifications({ strict: true }), generateDueSoonNotifications({ strict: true })]);
  assert.equal(await Notification.countDocuments(), 1);
  const notification = await Notification.findOne();
  assert.equal((await request("DELETE", `/notifications/${notification._id}`)).status, 200);
  assert.equal((await request("GET", "/notifications")).body.notifications.length, 0);
  assert.equal((await generateDueSoonNotifications({ strict: true })).notificationsCreated, 0);
});
test("removed members receive no new task notifications", async () => {
  const outsider = new mongoose.Types.ObjectId();
  assert.equal(await createNotification({ recipient: outsider, workspace: workspace._id, type: "comment-added", title: "Private", message: "Private task content" }), null);
});
test("expired token cleanup preserves the account", async () => {
  await User.updateOne({ _id: owner._id }, { $set: { verificationToken: "expired", verificationTokenExpires: new Date(0), resetPasswordToken: "expired", resetPasswordExpires: new Date(0) } });
  const result = await cleanupExpiredTokens(); assert.equal(result.resetTokensCleared, 1);
  const next = await User.findById(owner._id).select("+resetPasswordToken +verificationToken");
  assert.ok(next); assert.equal(next.resetPasswordToken, undefined); assert.equal(next.verificationToken, undefined);
});
test("concurrent membership saves reject stale authority", async () => {
  const first = await Workspace.findById(workspace._id); const stale = await Workspace.findById(workspace._id);
  first.description = "new state"; await first.save(); stale.description = "stale state";
  await assert.rejects(stale.save(), { name: "VersionError" });
});
test("transaction abort preserves child records", async () => {
  await assert.rejects(mongoose.connection.transaction(async (session) => { await Task.deleteMany({ project: project._id }, { session }); throw new Error("abort"); }), /abort/);
  assert.ok(await Task.findById(task._id));
});
test("API project/task/checklist/comment/archive/restore/delete smoke uses the real database", async () => {
  const created = await request("POST", `/workspaces/${workspace._id}/projects`, { name: "API smoke" });
  assert.equal(created.status, 201); const projectId = created.body.project._id;
  const taskResult = await request("POST", `/projects/${projectId}/tasks`, { title: "API task" });
  assert.equal(taskResult.status, 201); const taskId = taskResult.body.task._id;
  assert.equal((await request("PATCH", `/tasks/${taskId}`, { status: "done" })).status, 200);
  assert.equal((await request("POST", `/tasks/${taskId}/comments`, { body: "Smoke comment" })).status, 201);
  assert.equal((await request("POST", `/tasks/${taskId}/subtasks`, { title: "Smoke checklist" })).status, 201);
  assert.equal((await request("PATCH", `/projects/${projectId}`, { status: "archived" })).status, 200);
  const archive = await request("GET", `/workspaces/${workspace._id}/projects?status=archived`);
  assert.equal(archive.body.projects[0].progress, 100);
  assert.equal((await request("PATCH", `/projects/${projectId}`, { status: "active" })).status, 200);
  assert.equal((await request("DELETE", `/projects/${projectId}`)).status, 200);
  assert.equal(await Task.countDocuments({ project: projectId }), 0);
  assert.equal(await TaskComment.countDocuments({ project: projectId }), 0);
  assert.equal(await TaskActivity.countDocuments({ project: projectId }), 0);
  assert.ok(await Task.findById(task._id), "Unrelated project task must survive");
});
test("task and workspace deletions remove related records with real transactions", async () => {
  await TaskComment.create({ task: task._id, project: project._id, workspace: workspace._id, author: owner._id, body: "Test" });
  await TaskActivity.create({ task: task._id, project: project._id, workspace: workspace._id, actor: owner._id, action: "task_created" });
  assert.equal((await request("DELETE", `/tasks/${task._id}`)).status, 200);
  assert.equal(await TaskComment.countDocuments(), 0); assert.equal(await TaskActivity.countDocuments(), 0); assert.equal(await Notification.countDocuments(), 0);
  await Task.create({ title: "Another task", workspace: workspace._id, project: project._id, createdBy: owner._id });
  assert.equal((await request("DELETE", `/workspaces/${workspace._id}`)).status, 200);
  assert.equal(await Task.countDocuments(), 0); assert.equal(await Project.countDocuments(), 0);
});
function runStartup(extraEnv, args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ["index.js", ...args], { cwd: new URL("..", import.meta.url), env: { ...process.env, NODE_ENV: "production", FRONTEND_URL: "https://app.example.com", EMAIL_FROM: "FlowDesk <notify@example.com>", RESEND_API: "test-only", MONGODB_URI: replica.getUri(), ARCJET_ENV: "production", ...extraEnv }, windowsHide: true });
    let output = ""; child.stdout.on("data", (data) => { output += data; }); child.stderr.on("data", (data) => { output += data; });
    const timeout = setTimeout(() => child.kill(), 30000);
    child.on("exit", (code) => { clearTimeout(timeout); resolve({ code, output }); });
  });
}
test("production startup validates configuration and real replica-set indexes without sending email", async () => {
  const good = await runStartup({}, ["--check-startup"]); assert.equal(good.code, 0, good.output);
  const missing = await runStartup({ JWT_SECRET: "" }, ["--check-config"]); assert.equal(missing.code, 1); assert.match(missing.output, /JWT_SECRET is required/);
  const offline = await runStartup({ MONGODB_URI: "mongodb://127.0.0.1:1/unavailable" }, ["--check-startup"]); assert.equal(offline.code, 1); assert.match(offline.output, /Server startup failed/);
});
