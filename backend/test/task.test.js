import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "flowdesk-task-test-secret";

const IDS = {
  owner: "507f1f77bcf86cd799439031",
  admin: "507f1f77bcf86cd799439032",
  member: "507f1f77bcf86cd799439033",
  viewer: "507f1f77bcf86cd799439034",
  outsider: "507f1f77bcf86cd799439035",
  workspace: "607f1f77bcf86cd799439031",
  otherWorkspace: "607f1f77bcf86cd799439032",
  project: "707f1f77bcf86cd799439031",
  task: "807f1f77bcf86cd799439031",
};

let User; let Workspace; let Project; let Task; let TaskActivity; let TaskComment; let Notification; let workspaceRoutes; let projectRoutes; let taskRoutes;
let server; let baseUrl;
const originals = {};
const users = new Map(); const workspaces = new Map(); const projects = new Map(); const tasks = new Map();
const activities = [];
const comments = new Map();
const eventNotifications = [];
const id = (value) => (value?._id ?? value)?.toString();
const tokenFor = (userId) => jwt.sign({ userId }, process.env.JWT_SECRET);

const chain = (resolve) => {
  const state = { sort: null, select: null, populate: null };
  const result = {
    sort(value) { state.sort = value; return result; },
    select(value) { state.select = value; return result; },
    populate(value) { state.populate = value; return result; },
    then(onFulfilled, onRejected) { return Promise.resolve(resolve(state)).then(onFulfilled, onRejected); },
  };
  return result;
};

const makeWorkspace = (workspaceId = IDS.workspace, members) => {
  const workspace = { _id: workspaceId, name: "Workspace", owner: members?.[0]?.user ?? IDS.owner, members: members ?? [
    { user: IDS.owner, role: "owner" }, { user: IDS.admin, role: "admin" },
    { user: IDS.member, role: "member" }, { user: IDS.viewer, role: "viewer" },
  ] };
  workspaces.set(workspaceId, workspace); return workspace;
};
const makeProject = (overrides = {}) => {
  const project = { _id: overrides._id ?? IDS.project, name: "Launch", color: "#3B82F6", status: "active", workspace: overrides.workspace ?? IDS.workspace };
  projects.set(id(project._id), project); return project;
};
const makeSubtasks = (items = []) => {
  const list = [];
  const add = (item) => {
    const subtask = { _id: item._id ?? new mongoose.Types.ObjectId().toString(), title: item.title, completed: item.completed ?? false, createdBy: item.createdBy, createdAt: item.createdAt ?? new Date(), completedAt: item.completedAt ?? null };
    subtask.deleteOne = () => { const index = list.indexOf(subtask); if (index >= 0) list.splice(index, 1); };
    Array.prototype.push.call(list, subtask);
    return subtask;
  };
  list.push = (...next) => { next.forEach(add); return list.length; };
  list.id = (subtaskId) => list.find((subtask) => id(subtask._id) === id(subtaskId)) ?? null;
  items.forEach(add);
  return list;
};
const makeTask = (overrides = {}) => {
  const task = {
    _id: overrides._id ?? new mongoose.Types.ObjectId().toString(), title: overrides.title ?? "Write brief",
    description: overrides.description ?? "", project: overrides.project ?? IDS.project,
    workspace: overrides.workspace ?? IDS.workspace, status: overrides.status ?? "todo",
    priority: overrides.priority ?? "medium", assignees: overrides.assignees ?? [], dueDate: overrides.dueDate ?? null,
    labels: overrides.labels ?? [], createdBy: overrides.createdBy ?? IDS.owner, order: overrides.order ?? 1024,
    __v: overrides.__v ?? 0,
    subtasks: makeSubtasks(overrides.subtasks),
    createdAt: new Date(), updatedAt: new Date(),
    async save() { this.updatedAt = new Date(); this.__v += 1; tasks.set(id(this._id), this); return this; },
    async deleteOne() { tasks.delete(id(this._id)); }, async populate() { return this; },
  };
  tasks.set(id(task._id), task); return task;
};
const makeComment = (overrides = {}) => {
  const comment = { _id: overrides._id ?? new mongoose.Types.ObjectId().toString(), task: overrides.task ?? IDS.task, project: overrides.project ?? IDS.project, workspace: overrides.workspace ?? IDS.workspace, author: overrides.author ?? IDS.member, body: overrides.body ?? "A useful comment", editedAt: overrides.editedAt ?? null, createdAt: new Date(), updatedAt: new Date(), async save() { this.updatedAt = new Date(); comments.set(id(this._id), this); return this; }, async deleteOne() { comments.delete(id(this._id)); }, async populate() { return this; } };
  comments.set(id(comment._id), comment); return comment;
};
const matches = (task, filter) => {
  if (filter._id?.$ne && id(task._id) === id(filter._id.$ne)) return false;
  if (filter.project && id(task.project) !== id(filter.project)) return false;
  if (filter.workspace && id(task.workspace) !== id(filter.workspace)) return false;
  if (filter.assignees && !task.assignees.map(id).includes(id(filter.assignees))) return false;
  if (typeof filter.status === "string" && task.status !== filter.status) return false;
  if (filter.status?.$ne && task.status === filter.status.$ne) return false;
  if (filter.priority && task.priority !== filter.priority) return false;
  if (filter.dueDate?.$gte && (!task.dueDate || new Date(task.dueDate) < filter.dueDate.$gte)) return false;
  if (filter.dueDate?.$lte && (!task.dueDate || new Date(task.dueDate) > filter.dueDate.$lte)) return false;
  if (filter.$or && !filter.$or.some((entry) => { const [field, regex] = Object.entries(entry)[0]; return field === "labels" ? task.labels.some((label) => regex.test(label)) : regex.test(task[field]); })) return false;
  return true;
};
const request = async (method, path, userId, body) => {
  const response = await fetch(`${baseUrl}${path}`, { method, headers: {
    ...(userId ? { Authorization: `Bearer ${tokenFor(userId)}` } : {}),
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
  }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, body: await response.json() };
};

before(async () => {
  ({ default: User } = await import("../models/user.js")); ({ default: Workspace } = await import("../models/workspace.js"));
  ({ default: Project } = await import("../models/project.js")); ({ default: Task } = await import("../models/task.js"));
  ({ default: TaskActivity } = await import("../models/task-activity.js"));
  ({ default: TaskComment } = await import("../models/task-comment.js"));
  ({ default: Notification } = await import("../models/notification.js"));
  ({ default: workspaceRoutes } = await import("../routes/workspace.js")); ({ default: projectRoutes } = await import("../routes/project.js")); ({ default: taskRoutes } = await import("../routes/task.js"));
  Object.assign(originals, { userFindById: User.findById, workspaceFindById: Workspace.findById, projectFindById: Project.findById, taskFindById: Task.findById, taskFind: Task.find, taskFindOne: Task.findOne, taskCreate: Task.create, activityCreate: TaskActivity.create, activityFind: TaskActivity.find, commentCreate: TaskComment.create, commentFind: TaskComment.find, commentFindById: TaskComment.findById, notificationCreate: Notification.create });
  originals.transaction = mongoose.connection.transaction;
  mongoose.connection.transaction = async (callback) => callback({ testSession: true });
  for (const model of [TaskActivity, TaskComment, Notification]) {
    originals[model.modelName + "DeleteMany"] = model.deleteMany;
    model.deleteMany = async () => ({ deletedCount: 0 });
  }
  User.findById = async (userId) => users.get(id(userId)) ?? null;
  Workspace.findById = (workspaceId) => chain(() => workspaces.get(id(workspaceId)) ?? null);
  Project.findById = (projectId) => chain(() => projects.get(id(projectId)) ?? null);
  Task.findById = (taskId) => chain(() => tasks.get(id(taskId)) ?? null);
  Task.findOne = (filter) => chain(() => [...tasks.values()].filter((task) => matches(task, filter)).sort((a, b) => b.order - a.order)[0] ?? null);
  Task.find = (filter) => chain((state) => {
    const found = [...tasks.values()].filter((task) => matches(task, filter));
    if (state.sort) { const [field, direction] = Object.entries(state.sort)[0]; found.sort((a, b) => ((a[field] ?? 0) > (b[field] ?? 0) ? 1 : -1) * direction); }
    return found;
  });
  Task.create = async (data) => makeTask({ ...data, project: id(data.project), workspace: id(data.workspace), createdBy: id(data.createdBy) });
  TaskActivity.create = async (data) => { const activity = { _id: new mongoose.Types.ObjectId().toString(), createdAt: new Date(), ...data }; activities.push(activity); return activity; };
  TaskActivity.find = (filter) => chain(() => activities.filter((activity) => id(activity.task) === id(filter.task) && id(activity.workspace) === id(filter.workspace)));
  TaskComment.create = async (data) => makeComment({ ...data, task: id(data.task), project: id(data.project), workspace: id(data.workspace), author: id(data.author) });
  TaskComment.find = (filter) => chain(() => [...comments.values()].filter((comment) => id(comment.task) === id(filter.task) && id(comment.workspace) === id(filter.workspace)));
  TaskComment.findById = async (commentId) => comments.get(id(commentId)) ?? null;
  Notification.create = async (data) => { const notification = { _id: new mongoose.Types.ObjectId().toString(), ...data }; eventNotifications.push(notification); return notification; };
  const app = express(); app.use(express.json()); app.use("/api-v1/workspaces", workspaceRoutes); app.use("/api-v1/projects", projectRoutes); app.use("/api-v1/tasks", taskRoutes); app.use((error, req, res, next) => res.status(500).json({ message: error.message }));
  await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); }); baseUrl = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(() => {
  users.clear(); workspaces.clear(); projects.clear(); tasks.clear(); comments.clear(); activities.length = 0; eventNotifications.length = 0;
  for (const key of ["owner", "admin", "member", "viewer", "outsider"]) users.set(IDS[key], { _id: IDS[key], name: key, email: `${key}@example.com` });
  makeWorkspace(); makeWorkspace(IDS.otherWorkspace, [{ user: IDS.outsider, role: "owner" }]); makeProject();
});
after(async () => {
  mongoose.connection.transaction = originals.transaction;
  for (const model of [TaskActivity, TaskComment, Notification]) model.deleteMany = originals[model.modelName + "DeleteMany"];
  User.findById = originals.userFindById; Workspace.findById = originals.workspaceFindById; Project.findById = originals.projectFindById;
  Task.findById = originals.taskFindById; Task.find = originals.taskFind; Task.findOne = originals.taskFindOne; Task.create = originals.taskCreate;
  TaskActivity.create = originals.activityCreate;
  TaskActivity.find = originals.activityFind; TaskComment.create = originals.commentCreate; TaskComment.find = originals.commentFind; TaskComment.findById = originals.commentFindById;
  Notification.create = originals.notificationCreate;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test("task creation requires authentication", async () => assert.equal((await request("POST", `/api-v1/projects/${IDS.project}/tasks`, null, { title: "Task" })).status, 401));
for (const role of ["owner", "admin", "member"]) test(`${role} can create tasks`, async () => {
  const response = await request("POST", `/api-v1/projects/${IDS.project}/tasks`, IDS[role], { title: `${role} task`, labels: [" UX ", "ux"] });
  assert.equal(response.status, 201); assert.deepEqual(response.body.task.labels, ["ux"]); assert.equal(response.body.task.workspace, IDS.workspace);
});
test("task creation notifies assigned users except the actor", async () => {
  const response = await request("POST", `/api-v1/projects/${IDS.project}/tasks`, IDS.owner, {
    title: "Assigned task",
    assignees: [IDS.owner, IDS.member],
  });
  assert.equal(response.status, 201);
  assert.equal(eventNotifications.length, 1);
  assert.equal(id(eventNotifications[0].recipient), IDS.member);
  assert.equal(eventNotifications[0].type, "task-assigned");
  assert.equal(eventNotifications[0].link, `/dashboard/tasks/${response.body.task._id}`);
});
test("notification failures do not fail task creation", async () => {
  const create = Notification.create;
  const error = console.error;
  Notification.create = async () => { throw new Error("Notification storage unavailable"); };
  console.error = () => {};
  try {
    const response = await request("POST", `/api-v1/projects/${IDS.project}/tasks`, IDS.owner, {
      title: "Reliable task creation",
      assignees: [IDS.member],
    });
    assert.equal(response.status, 201);
    assert.equal(tasks.size, 1);
  } finally {
    Notification.create = create;
    console.error = error;
  }
});
test("viewer cannot create tasks", async () => assert.equal((await request("POST", `/api-v1/projects/${IDS.project}/tasks`, IDS.viewer, { title: "No" })).status, 403));
test("only workspace members can be assigned", async () => assert.equal((await request("POST", `/api-v1/projects/${IDS.project}/tasks`, IDS.owner, { title: "Task", assignees: [IDS.outsider] })).status, 400));
test("invalid and unsupported task fields are rejected", async () => {
  assert.equal((await request("POST", `/api-v1/projects/${IDS.project}/tasks`, IDS.owner, { title: "x" })).status, 400);
  assert.equal((await request("POST", `/api-v1/projects/${IDS.project}/tasks`, IDS.owner, { title: "Task", workspace: IDS.otherWorkspace })).status, 400);
});
test("viewer can list project tasks and filters are scoped", async () => {
  makeTask({ priority: "high" }); makeTask({ priority: "low" }); makeTask({ workspace: IDS.otherWorkspace });
  const response = await request("GET", `/api-v1/projects/${IDS.project}/tasks?priority=high`, IDS.viewer);
  assert.equal(response.status, 200); assert.equal(response.body.tasks.length, 1); assert.equal(response.body.tasks[0].priority, "high");
});
test("outsider cannot discover project tasks", async () => assert.equal((await request("GET", `/api-v1/projects/${IDS.project}/tasks`, IDS.outsider)).status, 403));
test("task ID cannot bypass project-workspace integrity", async () => {
  makeTask({ _id: IDS.task, workspace: IDS.otherWorkspace });
  assert.equal((await request("GET", `/api-v1/tasks/${IDS.task}`, IDS.owner)).status, 404);
});
test("invalid and missing task IDs return clean errors", async () => {
  assert.equal((await request("GET", "/api-v1/tasks/not-an-id", IDS.owner)).status, 400);
  assert.equal((await request("GET", `/api-v1/tasks/${IDS.task}`, IDS.owner)).status, 404);
});
test("member updates and moves a task", async () => {
  makeTask({ _id: IDS.task });
  const updated = await request("PATCH", `/api-v1/tasks/${IDS.task}`, IDS.member, { priority: "critical" });
  assert.equal(updated.body.task.priority, "critical");
  const moved = await request("PATCH", `/api-v1/tasks/${IDS.task}/move`, IDS.member, { status: "review", order: 512, version: updated.body.task.__v });
  assert.equal(moved.status, 200); assert.equal(moved.body.task.status, "review"); assert.equal(moved.body.task.order, 512);
});
test("task updates notify only new assignees and status stakeholders", async () => {
  makeTask({ _id: IDS.task, assignees: [IDS.member], createdBy: IDS.owner });
  const response = await request("PATCH", `/api-v1/tasks/${IDS.task}`, IDS.admin, {
    assignees: [IDS.viewer],
    status: "review",
  });
  assert.equal(response.status, 200);
  const assignmentRecipients = eventNotifications
    .filter((item) => item.type === "task-assigned")
    .map((item) => id(item.recipient));
  assert.deepEqual(assignmentRecipients, [IDS.viewer]);
  const statusRecipients = eventNotifications
    .filter((item) => item.type === "task-status-changed")
    .map((item) => id(item.recipient))
    .sort();
  assert.deepEqual(statusRecipients, [IDS.owner, IDS.viewer].sort());
  assert.ok(eventNotifications.find((item) => item.type === "task-status-changed").message.includes("todo to review"));
  assert.equal(eventNotifications.some((item) => id(item.recipient) === IDS.member), false);
});
test("viewer cannot update or move tasks", async () => {
  makeTask({ _id: IDS.task });
  assert.equal((await request("PATCH", `/api-v1/tasks/${IDS.task}`, IDS.viewer, { priority: "high" })).status, 403);
  assert.equal((await request("PATCH", `/api-v1/tasks/${IDS.task}/move`, IDS.viewer, { status: "done", order: 1, version: 0 })).status, 403);
});
test("empty updates and invalid moves are rejected", async () => {
  makeTask({ _id: IDS.task });
  assert.equal((await request("PATCH", `/api-v1/tasks/${IDS.task}`, IDS.owner, {})).status, 400);
  assert.equal((await request("PATCH", `/api-v1/tasks/${IDS.task}/move`, IDS.owner, { status: "blocked", order: -1, version: 0 })).status, 400);
});

test("same-column reorder calculates a beginning order", async () => {
  const first = makeTask({ order: 1024 });
  makeTask({ order: 2048 });
  makeTask({ _id: IDS.task, order: 3072 });
  const response = await request("PATCH", `/api-v1/tasks/${IDS.task}/move`, IDS.member, {
    status: "todo", previousTaskId: null, nextTaskId: id(first._id), version: 0,
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.task.order, 512);
  assert.equal(eventNotifications.length, 0);
});

test("cross-column reorder moves between adjacent tasks", async () => {
  const previous = makeTask({ status: "review", order: 1024 });
  const next = makeTask({ status: "review", order: 2048 });
  makeTask({ _id: IDS.task, status: "todo" });
  const response = await request("PATCH", `/api-v1/tasks/${IDS.task}/move`, IDS.admin, {
    status: "review", previousTaskId: id(previous._id), nextTaskId: id(next._id), version: 0,
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.task.status, "review");
  assert.equal(response.body.task.order, 1536);
});

test("moving into an empty column receives the default order", async () => {
  makeTask({ _id: IDS.task, status: "todo" });
  const response = await request("PATCH", `/api-v1/tasks/${IDS.task}/move`, IDS.owner, {
    status: "done", previousTaskId: null, nextTaskId: null, version: 0,
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.task.order, 1024);
});

test("invalid neighbor references are rejected", async () => {
  makeTask({ _id: IDS.task });
  const response = await request("PATCH", `/api-v1/tasks/${IDS.task}/move`, IDS.owner, {
    status: "review", previousTaskId: new mongoose.Types.ObjectId().toString(), nextTaskId: null, version: 0,
  });
  assert.equal(response.status, 400);
});

test("small ordering gaps normalize only the target column", async () => {
  const previous = makeTask({ status: "review", order: 1 });
  const next = makeTask({ status: "review", order: 1.0000001 });
  const untouched = makeTask({ status: "todo", order: 77 });
  makeTask({ _id: IDS.task, status: "todo", order: 2048 });
  const response = await request("PATCH", `/api-v1/tasks/${IDS.task}/move`, IDS.owner, {
    status: "review", previousTaskId: id(previous._id), nextTaskId: id(next._id), version: 0,
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.task.order, 1536);
  assert.equal(untouched.order, 77);
});

test("stale move versions return a conflict", async () => {
  makeTask({ _id: IDS.task, __v: 2 });
  const response = await request("PATCH", `/api-v1/tasks/${IDS.task}/move`, IDS.owner, {
    status: "done", previousTaskId: null, nextTaskId: null, version: 1,
  });
  assert.equal(response.status, 409);
});
test("owner and admin can delete any task", async () => {
  for (const role of ["owner", "admin"]) { makeTask({ _id: IDS.task, createdBy: IDS.member }); assert.equal((await request("DELETE", `/api-v1/tasks/${IDS.task}`, IDS[role])).status, 200); }
});
test("member can delete only a task they created", async () => {
  makeTask({ _id: IDS.task, createdBy: IDS.member }); assert.equal((await request("DELETE", `/api-v1/tasks/${IDS.task}`, IDS.member)).status, 200);
  makeTask({ _id: IDS.task, createdBy: IDS.owner }); assert.equal((await request("DELETE", `/api-v1/tasks/${IDS.task}`, IDS.member)).status, 403);
});
test("viewer cannot delete tasks", async () => { makeTask({ _id: IDS.task }); assert.equal((await request("DELETE", `/api-v1/tasks/${IDS.task}`, IDS.viewer)).status, 403); });
test("my tasks returns only assignments in the authorized workspace", async () => {
  makeTask({ assignees: [IDS.member] }); makeTask({ assignees: [IDS.owner] }); makeTask({ workspace: IDS.otherWorkspace, assignees: [IDS.member] });
  const response = await request("GET", `/api-v1/workspaces/${IDS.workspace}/my-tasks?assignee=${IDS.owner}`, IDS.member);
  assert.equal(response.status, 200); assert.equal(response.body.tasks.length, 1);
});
test("done tasks can be excluded without losing other statuses", async () => {
  makeTask({ status: "done" }); makeTask({ status: "todo" });
  const response = await request("GET", `/api-v1/projects/${IDS.project}/tasks?includeCompleted=false`, IDS.member);
  assert.deepEqual(response.body.tasks.map((task) => task.status), ["todo"]);
});

test("content managers create, rename, complete, and delete subtasks", async () => {
  makeTask({ _id: IDS.task });
  const created = await request("POST", `/api-v1/tasks/${IDS.task}/subtasks`, IDS.member, { title: "Check responsive states" });
  assert.equal(created.status, 201);
  const subtaskId = created.body.subtask._id;
  const renamed = await request("PATCH", `/api-v1/tasks/${IDS.task}/subtasks/${subtaskId}`, IDS.member, { title: "Check all responsive states" });
  assert.equal(renamed.body.subtask.title, "Check all responsive states");
  const completed = await request("PATCH", `/api-v1/tasks/${IDS.task}/subtasks/${subtaskId}`, IDS.admin, { completed: true });
  assert.equal(completed.body.subtask.completed, true);
  assert.ok(completed.body.subtask.completedAt);
  assert.ok(activities.some((activity) => activity.action === "subtask_completed"));
  assert.equal((await request("DELETE", `/api-v1/tasks/${IDS.task}/subtasks/${subtaskId}`, IDS.owner)).status, 200);
});

test("viewers cannot manage subtasks", async () => {
  makeTask({ _id: IDS.task });
  assert.equal((await request("POST", `/api-v1/tasks/${IDS.task}/subtasks`, IDS.viewer, { title: "Read only" })).status, 403);
});

test("members create, read, edit, and delete their own comments", async () => {
  makeTask({ _id: IDS.task });
  const created = await request("POST", `/api-v1/tasks/${IDS.task}/comments`, IDS.member, { body: "Initial note" });
  assert.equal(created.status, 201);
  const commentId = created.body.comment._id;
  const listed = await request("GET", `/api-v1/tasks/${IDS.task}/comments`, IDS.viewer);
  assert.equal(listed.status, 200); assert.equal(listed.body.comments.length, 1);
  const edited = await request("PATCH", `/api-v1/tasks/${IDS.task}/comments/${commentId}`, IDS.member, { body: "Edited note" });
  assert.equal(edited.status, 200); assert.equal(edited.body.comment.body, "Edited note"); assert.ok(edited.body.comment.editedAt);
  assert.equal((await request("DELETE", `/api-v1/tasks/${IDS.task}/comments/${commentId}`, IDS.member)).status, 200);
});
test("new comments notify task stakeholders without notifying the commenter", async () => {
  makeTask({ _id: IDS.task, assignees: [IDS.member, IDS.viewer], createdBy: IDS.owner });
  const body = "This is a deliberately long comment preview that should be shortened before it is stored inside the notification message for recipients.";
  const response = await request("POST", `/api-v1/tasks/${IDS.task}/comments`, IDS.member, { body });
  assert.equal(response.status, 201);
  assert.deepEqual(
    eventNotifications.map((item) => id(item.recipient)).sort(),
    [IDS.owner, IDS.viewer].sort(),
  );
  assert.ok(eventNotifications.every((item) => item.type === "comment-added"));
  assert.ok(eventNotifications.every((item) => !item.message.includes(body)));
});

test("users cannot edit another user's comment", async () => {
  makeTask({ _id: IDS.task });
  const comment = makeComment({ task: IDS.task, author: IDS.owner });
  assert.equal((await request("PATCH", `/api-v1/tasks/${IDS.task}/comments/${comment._id}`, IDS.member, { body: "Changed" })).status, 403);
});

test("owners and admins can moderate comment deletion but viewers remain read-only", async () => {
  makeTask({ _id: IDS.task });
  assert.equal((await request("POST", `/api-v1/tasks/${IDS.task}/comments`, IDS.viewer, { body: "Not allowed" })).status, 403);
  for (const role of ["owner", "admin"]) {
    const comment = makeComment({ task: IDS.task, author: IDS.member });
    assert.equal((await request("DELETE", `/api-v1/tasks/${IDS.task}/comments/${comment._id}`, IDS[role])).status, 200);
  }
});

test("comment IDs cannot cross task boundaries", async () => {
  makeTask({ _id: IDS.task });
  const otherTask = makeTask();
  const comment = makeComment({ task: otherTask._id });
  assert.equal((await request("DELETE", `/api-v1/tasks/${IDS.task}/comments/${comment._id}`, IDS.owner)).status, 404);
});

test("non-members cannot access comments or activity", async () => {
  makeTask({ _id: IDS.task });
  assert.equal((await request("GET", `/api-v1/tasks/${IDS.task}/comments`, IDS.outsider)).status, 403);
  assert.equal((await request("GET", `/api-v1/tasks/${IDS.task}/activity`, IDS.outsider)).status, 403);
});

test("meaningful task actions appear in activity history", async () => {
  makeTask({ _id: IDS.task });
  await request("PATCH", `/api-v1/tasks/${IDS.task}`, IDS.member, { priority: "high", dueDate: "2030-01-01T12:00:00.000Z" });
  await request("POST", `/api-v1/tasks/${IDS.task}/comments`, IDS.member, { body: "Ready for review" });
  const response = await request("GET", `/api-v1/tasks/${IDS.task}/activity`, IDS.viewer);
  assert.equal(response.status, 200);
  assert.ok(response.body.activity.some((activity) => activity.action === "priority_changed"));
  assert.ok(response.body.activity.some((activity) => activity.action === "due_date_changed"));
  assert.ok(response.body.activity.some((activity) => activity.action === "comment_added"));
});


test("viewer cannot mutate a comment authored before demotion", async () => {
  makeTask({ _id: IDS.task });
  const comment = makeComment({ author: IDS.viewer });
  assert.equal((await request("PATCH", `/api-v1/tasks/${IDS.task}/comments/${comment._id}`, IDS.viewer, { body: "Changed" })).status, 403);
  assert.equal((await request("DELETE", `/api-v1/tasks/${IDS.task}/comments/${comment._id}`, IDS.viewer)).status, 403);
});
