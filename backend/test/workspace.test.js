import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "flowdesk-workspace-test-secret";

const IDS = {
  owner: "507f1f77bcf86cd799439011",
  admin: "507f1f77bcf86cd799439012",
  member: "507f1f77bcf86cd799439013",
  viewer: "507f1f77bcf86cd799439014",
  outsider: "507f1f77bcf86cd799439015",
  workspace: "607f1f77bcf86cd799439011",
  secondWorkspace: "607f1f77bcf86cd799439012",
};

let User;
let Workspace;
let WorkspaceInvitation;
let workspaceRoutes;
let server;
let baseUrl;

let originalUserFindById;
let originalWorkspaceCreate;
let originalWorkspaceFind;
let originalWorkspaceFindById;
let originalWorkspaceInvitationDeleteMany;

const users = new Map();
const workspaces = new Map();

const safeUser = (userId) => {
  const user = users.get(userId?.toString());
  if (!user) return userId;

  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    profilePicture: user.profilePicture,
  };
};

const populateWorkspace = (workspace, population) => {
  const paths = Array.isArray(population) ? population : [population];

  for (const config of paths) {
    if (config.path === "owner") {
      workspace.owner = safeUser(workspace.owner);
    }

    if (config.path === "members.user") {
      workspace.members = workspace.members.map((membership) => ({
        ...membership,
        user: safeUser(membership.user),
      }));
    }
  }

  return workspace;
};

const idsMatch = (left, right) => left?.toString() === right?.toString();

const makeWorkspace = ({
  id = IDS.workspace,
  owner = IDS.owner,
  members = [{ user: owner, role: "owner" }],
  name = "Engineering",
} = {}) => {
  const workspace = {
    _id: id,
    name,
    description: "Product engineering workspace",
    color: "#3B82F6",
    owner,
    members: members.map((membership) => ({
      joinedAt: new Date(),
      ...membership,
    })),
    createdAt: new Date(),
    updatedAt: new Date(),
    async save() {
      this.updatedAt = new Date();
      workspaces.set(this._id.toString(), this);
      return this;
    },
    async deleteOne() {
      workspaces.delete(this._id.toString());
    },
    async populate(population) {
      return populateWorkspace(this, population);
    },
  };

  workspaces.set(id, workspace);
  return workspace;
};

const tokenFor = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "1h" });

const apiRequest = async (method, path, { userId, body } = {}) => {
  const headers = {};

  if (userId) headers.Authorization = `Bearer ${tokenFor(userId)}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  return {
    status: response.status,
    body: await response.json(),
  };
};

before(async () => {
  ({ default: User } = await import("../models/user.js"));
  ({ default: Workspace } = await import("../models/workspace.js"));
  ({ default: WorkspaceInvitation } = await import("../models/workspace-invitation.js"));
  ({ default: workspaceRoutes } = await import("../routes/workspace.js"));

  originalUserFindById = User.findById;
  originalWorkspaceCreate = Workspace.create;
  originalWorkspaceFind = Workspace.find;
  originalWorkspaceFindById = Workspace.findById;
  originalWorkspaceInvitationDeleteMany = WorkspaceInvitation.deleteMany;

  User.findById = async (userId) => users.get(userId.toString()) ?? null;
  Workspace.create = async (data) => {
    const workspace = makeWorkspace({
      id: IDS.workspace,
      owner: data.owner.toString(),
      members: data.members.map((member) => ({
        user: member.user.toString(),
        role: member.role,
      })),
      name: data.name,
    });
    workspace.description = data.description ?? "";
    workspace.color = data.color ?? "#3B82F6";
    return workspace;
  };
  Workspace.find = (filter) => ({
    results: [...workspaces.values()]
        .filter((workspace) =>
          workspace.members.some((member) =>
            idsMatch(member.user, filter["members.user"]),
          ),
        ),
    sort() {
      this.results.sort((left, right) => right.updatedAt - left.updatedAt);
      return this;
    },
    async populate(population) {
      return this.results.map((workspace) =>
        populateWorkspace(workspace, population),
      );
    },
  });
  Workspace.findById = async (workspaceId) =>
    workspaces.get(workspaceId.toString()) ?? null;
  WorkspaceInvitation.deleteMany = async () => ({ deletedCount: 0 });

  const app = express();
  app.use(express.json());
  app.use("/api-v1/workspaces", workspaceRoutes);
  app.use((error, req, res, next) => {
    res.status(500).json({ message: error.message });
  });

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

beforeEach(() => {
  users.clear();
  workspaces.clear();

  for (const userId of Object.values(IDS).slice(0, 5)) {
    users.set(userId, {
      _id: userId,
      name: `User ${userId.slice(-2)}`,
      email: `user-${userId.slice(-2)}@example.com`,
      profilePicture: "",
    });
  }
});

after(async () => {
  User.findById = originalUserFindById;
  Workspace.create = originalWorkspaceCreate;
  Workspace.find = originalWorkspaceFind;
  Workspace.findById = originalWorkspaceFindById;
  WorkspaceInvitation.deleteMany = originalWorkspaceInvitationDeleteMany;

  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test("authenticated user creates a workspace and becomes its owner member", async () => {
  const result = await apiRequest("POST", "/api-v1/workspaces", {
    userId: IDS.owner,
    body: {
      name: "Engineering",
      description: "Product engineering workspace",
      color: "#2563EB",
    },
  });

  assert.equal(result.status, 201);
  assert.equal(result.body.workspace.owner._id, IDS.owner);
  assert.equal(result.body.workspace.members.length, 1);
  assert.deepEqual(
    {
      user: result.body.workspace.members[0].user._id,
      role: result.body.workspace.members[0].role,
    },
    { user: IDS.owner, role: "owner" },
  );
});

test("unauthenticated workspace creation is rejected", async () => {
  const result = await apiRequest("POST", "/api-v1/workspaces", {
    body: { name: "Engineering" },
  });

  assert.equal(result.status, 401);
});

test("user only receives workspaces where they are a member", async () => {
  makeWorkspace({ id: IDS.workspace, owner: IDS.owner });
  makeWorkspace({
    id: IDS.secondWorkspace,
    owner: IDS.admin,
    members: [{ user: IDS.admin, role: "owner" }],
    name: "Administration",
  });

  const result = await apiRequest("GET", "/api-v1/workspaces", {
    userId: IDS.owner,
  });

  assert.equal(result.status, 200);
  assert.equal(result.body.workspaces.length, 1);
  assert.equal(result.body.workspaces[0]._id, IDS.workspace);
});

test("non-member cannot access workspace details", async () => {
  makeWorkspace();

  const result = await apiRequest(
    "GET",
    `/api-v1/workspaces/${IDS.workspace}`,
    { userId: IDS.outsider },
  );

  assert.equal(result.status, 403);
  assert.equal(result.body.message, "You do not have access to this workspace.");
});

test("owner can update workspace settings", async () => {
  makeWorkspace();

  const result = await apiRequest(
    "PUT",
    `/api-v1/workspaces/${IDS.workspace}`,
    { userId: IDS.owner, body: { name: "Platform Engineering" } },
  );

  assert.equal(result.status, 200);
  assert.equal(result.body.workspace.name, "Platform Engineering");
});

test("admin can update workspace settings", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.admin, role: "admin" },
    ],
  });

  const result = await apiRequest(
    "PUT",
    `/api-v1/workspaces/${IDS.workspace}`,
    { userId: IDS.admin, body: { color: "#16A34A" } },
  );

  assert.equal(result.status, 200);
  assert.equal(result.body.workspace.color, "#16A34A");
});

test("ordinary member cannot update workspace settings", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.member, role: "member" },
    ],
  });

  const result = await apiRequest(
    "PUT",
    `/api-v1/workspaces/${IDS.workspace}`,
    { userId: IDS.member, body: { name: "Forbidden change" } },
  );

  assert.equal(result.status, 403);
});

test("viewer cannot update workspace settings", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.viewer, role: "viewer" },
    ],
  });

  const result = await apiRequest(
    "PUT",
    `/api-v1/workspaces/${IDS.workspace}`,
    { userId: IDS.viewer, body: { description: "Forbidden change" } },
  );

  assert.equal(result.status, 403);
});

test("only owner can delete a workspace", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.admin, role: "admin" },
    ],
  });

  const adminResult = await apiRequest(
    "DELETE",
    `/api-v1/workspaces/${IDS.workspace}`,
    { userId: IDS.admin },
  );
  assert.equal(adminResult.status, 403);
  assert.equal(workspaces.has(IDS.workspace), true);

  const ownerResult = await apiRequest(
    "DELETE",
    `/api-v1/workspaces/${IDS.workspace}`,
    { userId: IDS.owner },
  );
  assert.equal(ownerResult.status, 200);
  assert.equal(workspaces.has(IDS.workspace), false);
});

test("invalid workspace ID returns a client error", async () => {
  const result = await apiRequest("GET", "/api-v1/workspaces/not-an-id", {
    userId: IDS.owner,
  });

  assert.equal(result.status, 400);
});

test("workspace members endpoint rejects non-members", async () => {
  makeWorkspace();

  const result = await apiRequest(
    "GET",
    `/api-v1/workspaces/${IDS.workspace}/members`,
    { userId: IDS.outsider },
  );

  assert.equal(result.status, 403);
});

test("workspace members endpoint allows a viewer to read membership", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.viewer, role: "viewer" },
    ],
  });

  const result = await apiRequest(
    "GET",
    `/api-v1/workspaces/${IDS.workspace}/members`,
    { userId: IDS.viewer },
  );

  assert.equal(result.status, 200);
  assert.equal(result.body.members.length, 2);
  assert.equal(result.body.members[1].user.email, "user-14@example.com");
});

test("empty workspace update body is rejected", async () => {
  makeWorkspace();

  const result = await apiRequest(
    "PUT",
    `/api-v1/workspaces/${IDS.workspace}`,
    { userId: IDS.owner, body: {} },
  );

  assert.equal(result.status, 400);
});
