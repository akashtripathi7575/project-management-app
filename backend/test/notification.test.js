import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "flowdesk-notification-test-secret";

const IDS = {
  user: "507f1f77bcf86cd799439051",
  otherUser: "507f1f77bcf86cd799439052",
  actor: "507f1f77bcf86cd799439053",
  workspace: "607f1f77bcf86cd799439051",
};

let User;
let Workspace;
let Notification;
let Task;
let createNotification;
let createNotifications;
let generateDueSoonNotifications;
let notificationRoutes;
let server;
let baseUrl;
const originals = {};
const users = new Map();
const notifications = new Map();
const deduplicationKeys = new Set();
let dueTasks = [];
let dueTaskFilter;

const id = (value) => (value?._id ?? value)?.toString();
const tokenFor = (userId) => jwt.sign({ userId }, process.env.JWT_SECRET);

const matches = (notification, filter) => {
  if (filter.isDeleted?.$ne && notification.isDeleted === true) return false;
  if (filter._id && id(notification._id) !== id(filter._id)) return false;
  if (filter.recipient && id(notification.recipient) !== id(filter.recipient)) return false;
  if (filter.isRead !== undefined && notification.isRead !== filter.isRead) return false;
  if (filter.type && notification.type !== filter.type) return false;
  return true;
};

const chain = (resolve) => {
  const state = { sort: null, skip: 0, limit: Infinity };
  const result = {
    sort(value) { state.sort = value; return result; },
    skip(value) { state.skip = value; return result; },
    limit(value) { state.limit = value; return result; },
    then(onFulfilled, onRejected) {
      return Promise.resolve(resolve(state)).then(onFulfilled, onRejected);
    },
  };
  return result;
};

const makeNotification = (overrides = {}) => {
  const notification = {
    _id: overrides._id ?? new mongoose.Types.ObjectId().toString(),
    recipient: overrides.recipient ?? IDS.user,
    actor: overrides.actor ?? IDS.actor,
    workspace: overrides.workspace ?? IDS.workspace,
    type: overrides.type ?? "task-assigned",
    title: overrides.title ?? "Task assigned",
    message: overrides.message ?? "You were assigned to a task.",
    link: overrides.link ?? "/dashboard/tasks/807f1f77bcf86cd799439051",
    relatedEntity: overrides.relatedEntity,
    isRead: overrides.isRead ?? false,
    readAt: overrides.readAt ?? null,
    deduplicationKey: overrides.deduplicationKey,
    createdAt: overrides.createdAt ?? new Date(),
    updatedAt: overrides.updatedAt ?? new Date(),
    async save() {
      this.updatedAt = new Date();
      notifications.set(id(this._id), this);
      return this;
    },
  };
  notifications.set(id(notification._id), notification);
  if (notification.deduplicationKey) {
    deduplicationKeys.add(`${id(notification.recipient)}:${notification.deduplicationKey}`);
  }
  return notification;
};

const request = async (method, path, userId) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: userId ? { Authorization: `Bearer ${tokenFor(userId)}` } : {},
  });
  return { status: response.status, body: await response.json() };
};

before(async () => {
  ({ default: Workspace } = await import("../models/workspace.js"));
  originals.workspaceFindById = Workspace.findById;
  Workspace.findById = async () => ({ members: [IDS.user, IDS.otherUser, IDS.actor].map((user) => ({ user })) });
  ({ default: User } = await import("../models/user.js"));
  ({ default: Notification } = await import("../models/notification.js"));
  ({ default: Task } = await import("../models/task.js"));
  ({ createNotification, createNotifications } = await import("../libs/notification-service.js"));
  ({ generateDueSoonNotifications } = await import("../libs/due-notification-service.js"));
  ({ default: notificationRoutes } = await import("../routes/notification.js"));

  Object.assign(originals, {
    userFindById: User.findById,
    notificationCreate: Notification.create,
    notificationFind: Notification.find,
    notificationCountDocuments: Notification.countDocuments,
    notificationFindOne: Notification.findOne,
    notificationUpdateMany: Notification.updateMany,
    notificationFindOneAndDelete: Notification.findOneAndDelete,
    taskFind: Task.find,
  });

  User.findById = async (userId) => users.get(id(userId)) ?? null;
  Notification.create = async (data) => {
    const key = data.deduplicationKey
      ? `${id(data.recipient)}:${data.deduplicationKey}`
      : null;
    if (key && deduplicationKeys.has(key)) {
      const error = new Error("Duplicate notification");
      error.code = 11000;
      throw error;
    }
    return makeNotification(data);
  };
  Notification.find = (filter) => chain((state) => {
    const found = [...notifications.values()].filter((item) => matches(item, filter));
    found.sort((a, b) => {
      const dateDifference = new Date(b.createdAt) - new Date(a.createdAt);
      return dateDifference || id(b._id).localeCompare(id(a._id));
    });
    return found.slice(state.skip, state.skip + state.limit);
  });
  Notification.countDocuments = async (filter) =>
    [...notifications.values()].filter((item) => matches(item, filter)).length;
  Notification.findOne = async (filter) =>
    [...notifications.values()].find((item) => matches(item, filter)) ?? null;
  Notification.updateMany = async (filter, update) => {
    let modifiedCount = 0;
    for (const notification of notifications.values()) {
      if (!matches(notification, filter)) continue;
      Object.assign(notification, update.$set);
      modifiedCount += 1;
    }
    return { modifiedCount };
  };
  Notification.findOneAndDelete = async (filter) => {
    const notification = [...notifications.values()].find((item) => matches(item, filter));
    if (!notification) return null;
    notifications.delete(id(notification._id));
    return notification;
  };
  Task.find = (filter) => ({
    async populate() {
      dueTaskFilter = filter;
      return dueTasks;
    },
  });

  const app = express();
  app.use(express.json());
  app.use("/api-v1/notifications", notificationRoutes);
  app.use((error, req, res, next) => res.status(500).json({ message: error.message }));
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  users.clear();
  notifications.clear();
  deduplicationKeys.clear();
  dueTasks = [];
  dueTaskFilter = undefined;
  users.set(IDS.user, { _id: IDS.user, name: "Recipient", email: "recipient@example.com" });
  users.set(IDS.otherUser, { _id: IDS.otherUser, name: "Other", email: "other@example.com" });
  users.set(IDS.actor, { _id: IDS.actor, name: "Actor", email: "actor@example.com" });
});

after(async () => {
  Workspace.findById = originals.workspaceFindById;
  User.findById = originals.userFindById;
  Notification.create = originals.notificationCreate;
  Notification.find = originals.notificationFind;
  Notification.countDocuments = originals.notificationCountDocuments;
  Notification.findOne = originals.notificationFindOne;
  Notification.updateMany = originals.notificationUpdateMany;
  Notification.findOneAndDelete = originals.notificationFindOneAndDelete;
  Task.find = originals.taskFind;
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

test("notification model validates safe display fields", async () => {
  const notification = new Notification({
    recipient: IDS.user,
    type: "comment-added",
    title: "New comment",
    message: "A teammate commented on your task.",
    link: "/dashboard/tasks/807f1f77bcf86cd799439051",
  });
  await notification.validate();
  await assert.rejects(
    new Notification({
      recipient: IDS.user,
      type: "comment-added",
      title: "New comment",
      message: "Unsafe link",
      link: "https://example.com",
    }).validate(),
  );
});

test("notification service creates one notification", async () => {
  const notification = await createNotification({
    recipient: IDS.user,
    actor: IDS.actor,
    type: "task-assigned",
    title: "Task assigned",
    message: "You were assigned to Launch copy.",
  });
  assert.equal(id(notification.recipient), IDS.user);
  assert.equal(notification.isRead, false);
});

test("notification service excludes users and prevents recipient-scoped duplicates", async () => {
  const created = await createNotifications({
    recipients: [IDS.user, IDS.user, IDS.actor, IDS.otherUser],
    excludeUsers: [IDS.actor],
    type: "comment-added",
    title: "New comment",
    message: "A teammate added a comment.",
    deduplicationKey: "comment:1",
  });
  assert.equal(created.length, 2);
  assert.deepEqual(created.map((item) => id(item.recipient)).sort(), [IDS.otherUser, IDS.user].sort());

  const duplicate = await createNotification({
    recipient: IDS.user,
    type: "comment-added",
    title: "New comment",
    message: "Duplicate",
    deduplicationKey: "comment:1",
  });
  assert.equal(duplicate, null);
  assert.equal(notifications.size, 2);
});

test("due-soon generation filters eligible tasks, current members, and duplicate reminders", async () => {
  const now = new Date("2026-08-05T00:00:00.000Z");
  dueTasks = [{
    _id: "807f1f77bcf86cd799439051",
    title: "Prepare release",
    project: "707f1f77bcf86cd799439051",
    assignees: [IDS.user, IDS.otherUser],
    workspace: {
      _id: IDS.workspace,
      members: [{ user: IDS.user, role: "member" }],
    },
  }];

  const first = await generateDueSoonNotifications({ now });
  const second = await generateDueSoonNotifications({ now });
  assert.deepEqual(first, { tasksScanned: 1, notificationsCreated: 1 });
  assert.deepEqual(second, { tasksScanned: 1, notificationsCreated: 0 });
  assert.deepEqual(dueTaskFilter.status, { $ne: "done" });
  assert.equal(dueTaskFilter.dueDate.$gt.toISOString(), now.toISOString());
  assert.equal(dueTaskFilter.dueDate.$lte.toISOString(), "2026-08-06T00:00:00.000Z");
  assert.equal(notifications.size, 1);
  const [notification] = notifications.values();
  assert.equal(id(notification.recipient), IDS.user);
  assert.equal(notification.type, "task-due-soon");
  assert.equal(notification.deduplicationKey, "task-due-soon:807f1f77bcf86cd799439051:24h");
});

test("due-soon generation validates its configurable reminder window", async () => {
  await assert.rejects(
    generateDueSoonNotifications({ reminderWindowHours: 0 }),
    RangeError,
  );
});

test("notification APIs require authentication and validate IDs", async () => {
  assert.equal((await request("GET", "/api-v1/notifications", null)).status, 401);
  assert.equal((await request("PATCH", "/api-v1/notifications/not-an-id/read", IDS.user)).status, 400);
  assert.equal((await request("DELETE", "/api-v1/notifications/not-an-id", IDS.user)).status, 400);
});

test("notification list is recipient-isolated, newest-first, paginated, and filtered", async () => {
  makeNotification({ recipient: IDS.user, type: "task-assigned", createdAt: new Date("2026-01-01") });
  makeNotification({ recipient: IDS.user, type: "comment-added", createdAt: new Date("2026-01-02") });
  makeNotification({ recipient: IDS.user, type: "comment-added", isRead: true, createdAt: new Date("2026-01-03") });
  makeNotification({ recipient: IDS.otherUser, type: "comment-added", createdAt: new Date("2026-01-04") });

  const page = await request("GET", "/api-v1/notifications?page=1&limit=1&type=comment-added&unreadOnly=true", IDS.user);
  assert.equal(page.status, 200);
  assert.equal(page.body.notifications.length, 1);
  assert.equal(page.body.notifications[0].type, "comment-added");
  assert.equal(page.body.notifications[0].isRead, false);
  assert.deepEqual(page.body.pagination, {
    page: 1,
    limit: 1,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const all = await request("GET", "/api-v1/notifications?limit=2", IDS.user);
  assert.equal(all.body.notifications.length, 2);
  assert.equal(all.body.notifications[0].isRead, true);
  assert.equal(all.body.pagination.total, 3);
  assert.equal(all.body.pagination.hasNextPage, true);
});

test("unread count only includes the authenticated recipient", async () => {
  makeNotification({ recipient: IDS.user });
  makeNotification({ recipient: IDS.user, isRead: true });
  makeNotification({ recipient: IDS.otherUser });
  const response = await request("GET", "/api-v1/notifications/unread-count", IDS.user);
  assert.equal(response.status, 200);
  assert.equal(response.body.unreadCount, 1);
});

test("mark read is recipient-scoped and idempotent", async () => {
  const own = makeNotification({ recipient: IDS.user });
  const other = makeNotification({ recipient: IDS.otherUser });
  assert.equal((await request("PATCH", `/api-v1/notifications/${id(other._id)}/read`, IDS.user)).status, 404);

  const first = await request("PATCH", `/api-v1/notifications/${id(own._id)}/read`, IDS.user);
  assert.equal(first.status, 200);
  assert.equal(first.body.notification.isRead, true);
  assert.ok(first.body.notification.readAt);
  const firstReadAt = first.body.notification.readAt;

  const second = await request("PATCH", `/api-v1/notifications/${id(own._id)}/read`, IDS.user);
  assert.equal(second.status, 200);
  assert.equal(second.body.notification.readAt, firstReadAt);
});

test("mark all read affects only the authenticated user", async () => {
  makeNotification({ recipient: IDS.user });
  makeNotification({ recipient: IDS.user });
  const other = makeNotification({ recipient: IDS.otherUser });
  const response = await request("PATCH", "/api-v1/notifications/read-all", IDS.user);
  assert.equal(response.status, 200);
  assert.equal(response.body.updatedCount, 2);
  assert.equal(other.isRead, false);
  assert.equal([...notifications.values()].filter((item) => id(item.recipient) === IDS.user && !item.isRead).length, 0);
});

test("deletion affects only the authenticated recipient", async () => {
  const own = makeNotification({ recipient: IDS.user });
  const other = makeNotification({ recipient: IDS.otherUser });
  assert.equal((await request("DELETE", `/api-v1/notifications/${id(other._id)}`, IDS.user)).status, 404);
  assert.equal((await request("DELETE", `/api-v1/notifications/${id(own._id)}`, IDS.user)).status, 200);
  assert.equal(notifications.has(id(own._id)), false);
  assert.equal(notifications.has(id(other._id)), true);
});


test("due reminders skip archived or missing projects", async () => {
  dueTasks = [{ _id: "807f1f77bcf86cd799439051", title: "Archived task", project: { _id: "707f1f77bcf86cd799439051", status: "archived" }, assignees: [IDS.user], workspace: { _id: IDS.workspace, members: [{ user: IDS.user }] } }];
  const result = await generateDueSoonNotifications();
  assert.equal(result.notificationsCreated, 0);
  dueTasks[0].project = null;
  assert.equal((await generateDueSoonNotifications()).notificationsCreated, 0);
});

test("scheduled reminder failures propagate while ordinary events remain best effort", async () => {
  const original = Notification.create;
  Notification.create = async () => { throw new Error("database unavailable"); };
  try {
    dueTasks = [{ _id: "807f1f77bcf86cd799439051", title: "Pending task", project: { _id: "707f1f77bcf86cd799439051", status: "active" }, assignees: [IDS.user], workspace: { _id: IDS.workspace, members: [{ user: IDS.user }] } }];
    await assert.rejects(generateDueSoonNotifications({ strict: true }), /database unavailable/);
    assert.equal((await generateDueSoonNotifications()).notificationsCreated, 0);
  } finally { Notification.create = original; }
});
