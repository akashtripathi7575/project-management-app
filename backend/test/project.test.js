import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "flowdesk-project-test-secret";

const IDS = {
  owner: "507f1f77bcf86cd799439021",
  admin: "507f1f77bcf86cd799439022",
  member: "507f1f77bcf86cd799439023",
  viewer: "507f1f77bcf86cd799439024",
  outsider: "507f1f77bcf86cd799439025",
  workspace: "607f1f77bcf86cd799439021",
  otherWorkspace: "607f1f77bcf86cd799439022",
  project: "707f1f77bcf86cd799439021",
};

let User;
let Workspace;
let Project;
let Task;
let TaskComment;
let TaskActivity;
let Notification;
const deletionCalls = [];
let workspaceRoutes;
let projectRoutes;
let server;
let baseUrl;
const originals = {};
const users = new Map();
const workspaces = new Map();
const projects = new Map();

const id = (value) => (value?._id ?? value)?.toString();
const tokenFor = (userId) => jwt.sign({ userId }, process.env.JWT_SECRET);
const query = (resolve) => {
  const state = { sort: null, populate: null };
  const result = {
    sort(value) { state.sort = value; return result; },
    populate(value) { state.populate = value; return result; },
    then(onFulfilled, onRejected) {
      return Promise.resolve(resolve(state)).then(onFulfilled, onRejected);
    },
  };
  return result;
};

const makeWorkspace = ({ workspaceId = IDS.workspace, members } = {}) => {
  const workspace = {
    _id: workspaceId,
    name: workspaceId === IDS.workspace ? "Product" : "Private",
    color: "#3B82F6",
    owner: IDS.owner,
    members: members ?? [
      { user: IDS.owner, role: "owner" },
      { user: IDS.admin, role: "admin" },
      { user: IDS.member, role: "member" },
      { user: IDS.viewer, role: "viewer" },
    ],
  };
  workspaces.set(workspaceId, workspace);
  return workspace;
};

const populateProject = (project) => {
  if (typeof project.createdBy === "string") {
    const user = users.get(project.createdBy);
    project.createdBy = user ? { _id: user._id, name: user.name, email: user.email } : project.createdBy;
  }
  if (typeof project.workspace === "string") {
    const workspace = workspaces.get(project.workspace);
    project.workspace = workspace ? { _id: workspace._id, name: workspace.name, color: workspace.color } : project.workspace;
  }
  return project;
};

const makeProject = (overrides = {}) => {
  const project = {
    _id: overrides._id ?? new mongoose.Types.ObjectId().toString(),
    name: overrides.name ?? "Website launch",
    description: overrides.description ?? "Ship the new website",
    workspace: overrides.workspace ?? IDS.workspace,
    status: overrides.status ?? "active",
    deadline: overrides.deadline ?? null,
    color: overrides.color ?? "#3B82F6",
    createdBy: overrides.createdBy ?? IDS.owner,
    createdAt: overrides.createdAt ?? new Date(),
    updatedAt: overrides.updatedAt ?? new Date(),
    async save() { this.updatedAt = new Date(); projects.set(id(this._id), this); return this; },
    async deleteOne() { projects.delete(id(this._id)); },
    async populate() { return populateProject(this); },
    toObject() { return { ...this, save: undefined, deleteOne: undefined, populate: undefined, toObject: undefined }; },
  };
  projects.set(id(project._id), project);
  return project;
};

const matches = (project, filter) => {
  if (id(project.workspace) !== id(filter.workspace)) return false;
  if (filter.status?.$ne && project.status === filter.status.$ne) return false;
  if (typeof filter.status === "string" && project.status !== filter.status) return false;
  if (filter.$or && !filter.$or.some((entry) => {
    const [field, regex] = Object.entries(entry)[0];
    return regex.test(project[field]);
  })) return false;
  return true;
};

const request = async (method, path, userId, body) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(userId ? { Authorization: `Bearer ${tokenFor(userId)}` } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

before(async () => {
  ({ default: User } = await import("../models/user.js"));
  ({ default: Workspace } = await import("../models/workspace.js"));
  ({ default: Project } = await import("../models/project.js"));
  ({ default: workspaceRoutes } = await import("../routes/workspace.js"));
  ({ default: projectRoutes } = await import("../routes/project.js"));

  originals.userFindById = User.findById;
  originals.workspaceFindById = Workspace.findById;
  originals.projectCreate = Project.create;
  originals.projectFind = Project.find;
  originals.projectFindById = Project.findById;
  ({ default: Task } = await import("../models/task.js"));
  originals.taskAggregate = Task.aggregate;
  ({ default: TaskComment } = await import("../models/task-comment.js"));
  ({ default: TaskActivity } = await import("../models/task-activity.js"));
  ({ default: Notification } = await import("../models/notification.js"));
  originals.transaction = mongoose.connection.transaction;
  mongoose.connection.transaction = async (callback) => callback({ testSession: true });
  for (const model of [Task, TaskComment, TaskActivity, Notification]) {
    originals[model.modelName] = model.deleteMany;
    model.deleteMany = async (filter, options) => { deletionCalls.push({ model: model.modelName, filter, options }); return { deletedCount: 1 }; };
  }

  User.findById = async (userId) => users.get(id(userId)) ?? null;
  Workspace.findById = (workspaceId) => query(() => workspaces.get(id(workspaceId)) ?? null);
  Project.create = async (data) => makeProject({
    ...data,
    workspace: id(data.workspace),
    createdBy: id(data.createdBy),
    status: data.status ?? "active",
    color: data.color ?? "#3B82F6",
  });
  Project.find = (filter) => query((state) => {
    const found = [...projects.values()].filter((project) => matches(project, filter));
    if (state.sort) {
      const field = Object.keys(state.sort)[0];
      const direction = state.sort[field];
      found.sort((left, right) => {
        const a = left[field] ? new Date(left[field]).getTime() : Number.MAX_SAFE_INTEGER;
        const b = right[field] ? new Date(right[field]).getTime() : Number.MAX_SAFE_INTEGER;
        return (a - b) * direction;
      });
    }
    return found.map(populateProject);
  });
  Project.findById = (projectId) => query(() => projects.get(id(projectId)) ?? null);
  Task.aggregate = async () => [];

  const app = express();
  app.use(express.json());
  app.use("/api-v1/workspaces", workspaceRoutes);
  app.use("/api-v1/projects", projectRoutes);
  app.use((error, req, res, next) => res.status(500).json({ message: error.message }));
  await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  users.clear(); workspaces.clear(); projects.clear(); deletionCalls.length = 0;
  for (const [role, userId] of Object.entries(IDS).slice(0, 5)) {
    users.set(userId, { _id: userId, name: role, email: `${role}@example.com` });
  }
  makeWorkspace();
  makeWorkspace({ workspaceId: IDS.otherWorkspace, members: [{ user: IDS.outsider, role: "owner" }] });
});

after(async () => {
  User.findById = originals.userFindById;
  Workspace.findById = originals.workspaceFindById;
  Project.create = originals.projectCreate;
  Project.find = originals.projectFind;
  Project.findById = originals.projectFindById;
  Task.aggregate = originals.taskAggregate;
  mongoose.connection.transaction = originals.transaction;
  for (const model of [Task, TaskComment, TaskActivity, Notification]) model.deleteMany = originals[model.modelName];
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test("project creation requires authentication", async () => {
  assert.equal((await request("POST", `/api-v1/workspaces/${IDS.workspace}/projects`, null, { name: "Launch" })).status, 401);
});

for (const role of ["owner", "admin", "member"]) {
  test(`${role} can create a project`, async () => {
    const response = await request("POST", `/api-v1/workspaces/${IDS.workspace}/projects`, IDS[role], { name: `${role} project` });
    assert.equal(response.status, 201);
    assert.equal(response.body.project.name, `${role} project`);
    assert.equal("progress" in response.body.project, false);
  });
}

test("viewer cannot create a project", async () => {
  assert.equal((await request("POST", `/api-v1/workspaces/${IDS.workspace}/projects`, IDS.viewer, { name: "No access" })).status, 403);
});

test("non-member cannot list workspace projects", async () => {
  assert.equal((await request("GET", `/api-v1/workspaces/${IDS.workspace}/projects`, IDS.outsider)).status, 403);
});

test("viewer can list projects", async () => {
  makeProject();
  const response = await request("GET", `/api-v1/workspaces/${IDS.workspace}/projects`, IDS.viewer);
  assert.equal(response.status, 200);
  assert.equal(response.body.projects.length, 1);
});

test("project lists are scoped to the requested workspace", async () => {
  makeProject(); makeProject({ workspace: IDS.otherWorkspace });
  const response = await request("GET", `/api-v1/workspaces/${IDS.workspace}/projects`, IDS.member);
  assert.equal(response.body.projects.length, 1);
});

test("status filter returns only matching projects", async () => {
  makeProject({ status: "active" }); makeProject({ status: "completed" });
  const response = await request("GET", `/api-v1/workspaces/${IDS.workspace}/projects?status=completed`, IDS.member);
  assert.deepEqual(response.body.projects.map((project) => project.status), ["completed"]);
});

test("search matches names and descriptions case-insensitively", async () => {
  makeProject({ name: "Mobile Release" }); makeProject({ name: "Website", description: "mobile follow-up" }); makeProject({ name: "Other" });
  const response = await request("GET", `/api-v1/workspaces/${IDS.workspace}/projects?search=MOBILE`, IDS.member);
  assert.equal(response.body.projects.length, 2);
});

test("deadline sorting accepts ascending order", async () => {
  makeProject({ name: "Later", deadline: new Date("2030-02-01") });
  makeProject({ name: "Sooner", deadline: new Date("2030-01-01") });
  const response = await request("GET", `/api-v1/workspaces/${IDS.workspace}/projects?sort=deadline&order=asc`, IDS.member);
  assert.equal(response.body.projects[0].name, "Sooner");
});

test("invalid list status is rejected", async () => {
  assert.equal((await request("GET", `/api-v1/workspaces/${IDS.workspace}/projects?status=unknown`, IDS.member)).status, 400);
});

test("invalid project name is rejected", async () => {
  assert.equal((await request("POST", `/api-v1/workspaces/${IDS.workspace}/projects`, IDS.owner, { name: "x" })).status, 400);
});

test("invalid workspace ID is rejected for project listing", async () => {
  assert.equal((await request("GET", "/api-v1/workspaces/not-an-id/projects", IDS.owner)).status, 400);
});

test("invalid project status is rejected", async () => {
  assert.equal((await request("POST", `/api-v1/workspaces/${IDS.workspace}/projects`, IDS.owner, { name: "Launch", status: "blocked" })).status, 400);
});

test("invalid project deadline is rejected", async () => {
  assert.equal((await request("POST", `/api-v1/workspaces/${IDS.workspace}/projects`, IDS.owner, { name: "Launch", deadline: "tomorrow" })).status, 400);
});

test("unsupported create fields are rejected", async () => {
  assert.equal((await request("POST", `/api-v1/workspaces/${IDS.workspace}/projects`, IDS.owner, { name: "Launch", progress: 80 })).status, 400);
});

test("member can read project details", async () => {
  const project = makeProject({ _id: IDS.project });
  const response = await request("GET", `/api-v1/projects/${project._id}`, IDS.member);
  assert.equal(response.status, 200);
  assert.equal(response.body.project.name, project.name);
});

test("project progress is derived from completed tasks", async () => {
  makeProject({ _id: IDS.project });
  Task.aggregate = async () => [{ total: 4, completed: 3 }];
  const response = await request("GET", `/api-v1/projects/${IDS.project}`, IDS.member);
  Task.aggregate = async () => [];
  assert.equal(response.status, 200);
  assert.equal(response.body.project.progress, 75);
  assert.equal(response.body.project.completedTasks, 3);
  assert.equal(response.body.project.totalTasks, 4);
});

test("archived projects remain readable", async () => {
  makeProject({ _id: IDS.project, status: "archived" });
  const response = await request("GET", `/api-v1/projects/${IDS.project}`, IDS.viewer);
  assert.equal(response.status, 200);
  assert.equal(response.body.project.status, "archived");
});

test("invalid project ID is rejected", async () => {
  assert.equal((await request("GET", "/api-v1/projects/not-an-id", IDS.owner)).status, 400);
});

test("missing project returns not found", async () => {
  assert.equal((await request("GET", `/api-v1/projects/${IDS.project}`, IDS.owner)).status, 404);
});

test("project ID cannot bypass workspace membership", async () => {
  makeProject({ _id: IDS.project });
  assert.equal((await request("GET", `/api-v1/projects/${IDS.project}`, IDS.outsider)).status, 403);
});

test("member can update a project", async () => {
  makeProject({ _id: IDS.project });
  const response = await request("PATCH", `/api-v1/projects/${IDS.project}`, IDS.member, { status: "completed" });
  assert.equal(response.status, 200);
  assert.equal(response.body.project.status, "completed");
});

for (const role of ["owner", "admin"]) {
  test(`${role} can update a project`, async () => {
    makeProject({ _id: IDS.project });
    const response = await request("PATCH", `/api-v1/projects/${IDS.project}`, IDS[role], { name: `${role} update` });
    assert.equal(response.status, 200);
    assert.equal(response.body.project.name, `${role} update`);
  });
}

test("viewer cannot update a project", async () => {
  makeProject({ _id: IDS.project });
  assert.equal((await request("PATCH", `/api-v1/projects/${IDS.project}`, IDS.viewer, { name: "Changed" })).status, 403);
});

test("empty project update is rejected", async () => {
  makeProject({ _id: IDS.project });
  assert.equal((await request("PATCH", `/api-v1/projects/${IDS.project}`, IDS.owner, {})).status, 400);
});

test("deadline can be cleared", async () => {
  makeProject({ _id: IDS.project, deadline: new Date("2030-01-01") });
  const response = await request("PATCH", `/api-v1/projects/${IDS.project}`, IDS.admin, { deadline: null });
  assert.equal(response.status, 200);
  assert.equal(response.body.project.deadline, null);
});

for (const role of ["owner", "admin"]) {
  test(`${role} can delete a project`, async () => {
    makeProject({ _id: IDS.project });
    assert.equal((await request("DELETE", `/api-v1/projects/${IDS.project}`, IDS[role])).status, 200);
    assert.equal(projects.has(IDS.project), false);
  });
}

test("member cannot delete a project", async () => {
  makeProject({ _id: IDS.project });
  assert.equal((await request("DELETE", `/api-v1/projects/${IDS.project}`, IDS.member)).status, 403);
  assert.equal(projects.has(IDS.project), true);
});

test("viewer cannot delete a project", async () => {
  makeProject({ _id: IDS.project });
  assert.equal((await request("DELETE", `/api-v1/projects/${IDS.project}`, IDS.viewer)).status, 403);
});

test("deleting a project leaves workspace membership unchanged", async () => {
  makeProject({ _id: IDS.project });
  const before = workspaces.get(IDS.workspace).members.map((member) => ({ ...member }));
  await request("DELETE", `/api-v1/projects/${IDS.project}`, IDS.owner);
  assert.deepEqual(workspaces.get(IDS.workspace).members, before);
});


test("archive listing excludes archived projects by default and stays workspace scoped", async () => {
  makeProject({ _id: IDS.project, status: "archived" });
  makeProject({ _id: "707f1f77bcf86cd799439029", workspace: IDS.otherWorkspace, status: "archived" });
  const normal = await request("GET", `/api-v1/workspaces/${IDS.workspace}/projects`, IDS.viewer);
  assert.equal(normal.body.projects.length, 0);
  const archived = await request("GET", `/api-v1/workspaces/${IDS.workspace}/projects?status=archived`, IDS.viewer);
  assert.equal(archived.body.projects.length, 1);
  assert.equal(archived.body.projects[0]._id, IDS.project);
});

for (const role of ["owner", "admin", "member", "viewer", "outsider"]) {
  test(`${role} archive restore obeys existing permissions`, async () => {
    makeProject({ _id: IDS.project, status: "archived" });
    const result = await request("PATCH", `/api-v1/projects/${IDS.project}`, IDS[role], { status: "active" });
    assert.equal(result.status, ["viewer", "outsider"].includes(role) ? 403 : 200);
  });
}

test("permanent project deletion cleans child records inside the transaction", async () => {
  makeProject({ _id: IDS.project, status: "archived" });
  const result = await request("DELETE", `/api-v1/projects/${IDS.project}`, IDS.owner);
  assert.equal(result.status, 200);
  assert.equal(deletionCalls.length, 4);
  for (const call of deletionCalls) {
    assert.equal(id(call.filter.workspace), IDS.workspace);
    assert.equal(id(call.filter.project ?? call.filter["relatedEntity.project"]), IDS.project);
    assert.equal(call.options.session.testSession, true);
  }
});
