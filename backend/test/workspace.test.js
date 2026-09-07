import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

process.env.JWT_SECRET = "flowdesk-workspace-test-secret";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.NODE_ENV = "test";

const IDS = {
  owner: "507f1f77bcf86cd799439011",
  admin: "507f1f77bcf86cd799439012",
  member: "507f1f77bcf86cd799439013",
  viewer: "507f1f77bcf86cd799439014",
  outsider: "507f1f77bcf86cd799439015",
  workspace: "607f1f77bcf86cd799439011",
  secondWorkspace: "607f1f77bcf86cd799439012",
  invitation: "707f1f77bcf86cd799439011",
  secondInvitation: "707f1f77bcf86cd799439012",
};

let User;
let Workspace;
let WorkspaceInvitation;
let Project;
let Notification;
let workspaceRoutes;
let invitationRoutes;
let server;
let baseUrl;

let originalUserFindById;
let originalWorkspaceCreate;
let originalWorkspaceFind;
let originalWorkspaceFindById;
let originalWorkspaceInvitationDeleteMany;
let originalProjectDeleteMany;
let originalUserFindOne;
let originalWorkspaceInvitationCreate;
let originalWorkspaceInvitationFind;
let originalWorkspaceInvitationFindOne;
let originalWorkspaceInvitationUpdateMany;
let originalMongooseStartSession;
let originalNotificationCreate;

const users = new Map();
const workspaces = new Map();
const invitations = new Map();
const eventNotifications = [];
let invitationSequence = 0;

const createQuery = (resolver) => {
  const state = { populate: null, sort: null };
  const query = {
    populate(population) {
      state.populate = population;
      return query;
    },
    select() {
      return query;
    },
    session() {
      return query;
    },
    sort(sort) {
      state.sort = sort;
      return query;
    },
    then(resolve, reject) {
      return Promise.resolve()
        .then(() => resolver(state))
        .then(resolve, reject);
    },
  };
  return query;
};

const safeUser = (userId) => {
  if (userId?.email) return userId;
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

const populateInvitation = (invitation, population) => {
  const paths = Array.isArray(population) ? population : [population];

  for (const config of paths) {
    if (config.path === "workspace") {
      const workspace = workspaces.get(invitation.workspace?.toString());
      if (workspace) {
        invitation.workspace = {
          _id: workspace._id,
          name: workspace.name,
          color: workspace.color,
        };
      }
    }

    if (config.path === "invitedBy") {
      invitation.invitedBy = safeUser(invitation.invitedBy);
    }

    if (config.path === "acceptedBy" && invitation.acceptedBy) {
      invitation.acceptedBy = safeUser(invitation.acceptedBy);
    }
  }

  return invitation;
};

const idsMatch = (left, right) =>
  (left?._id ?? left)?.toString() === (right?._id ?? right)?.toString();

const getWorkspaceRoleForTest = (workspace, userId) =>
  workspace.members.find((member) => idsMatch(member.user, userId))?.role ?? null;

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

const makeInvitation = ({
  id = IDS.invitation,
  workspace = IDS.workspace,
  email = "user-15@example.com",
  role = "member",
  invitedBy = IDS.owner,
  tokenHash = "a".repeat(64),
  status = "pending",
  expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
} = {}) => {
  const invitation = {
    _id: id,
    workspace,
    email: email.toLowerCase(),
    role,
    invitedBy,
    tokenHash,
    status,
    expiresAt,
    acceptedBy: null,
    acceptedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    async save() {
      this.updatedAt = new Date();
      invitations.set(this._id.toString(), this);
      return this;
    },
    async populate(population) {
      return populateInvitation(this, population);
    },
    toObject() {
      return {
        _id: this._id,
        workspace: this.workspace,
        email: this.email,
        role: this.role,
        invitedBy: this.invitedBy,
        tokenHash: this.tokenHash,
        expiresAt: this.expiresAt,
        status: this.status,
        acceptedBy: this.acceptedBy,
        acceptedAt: this.acceptedAt,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt,
      };
    },
  };

  invitations.set(id, invitation);
  return invitation;
};

const invitationMatches = (invitation, filter) =>
  Object.entries(filter).every(([key, expected]) => {
    const actual = invitation[key];
    if (expected && typeof expected === "object" && "$lte" in expected) {
      return actual <= expected.$lte;
    }
    return idsMatch(actual, expected);
  });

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

const cleanupOriginals = [];
let originalTransaction;
before(async () => {
  ({ default: User } = await import("../models/user.js"));
  ({ default: Workspace } = await import("../models/workspace.js"));
  ({ default: WorkspaceInvitation } = await import("../models/workspace-invitation.js"));
  ({ default: Project } = await import("../models/project.js"));
  ({ default: Notification } = await import("../models/notification.js"));
  ({ default: workspaceRoutes } = await import("../routes/workspace.js"));
  ({ default: invitationRoutes } = await import("../routes/invitation.js"));

  originalTransaction = mongoose.connection.transaction;
  mongoose.connection.transaction = async (callback) => callback({ testSession: true });
  for (const path of ["task", "task-comment", "task-activity", "notification"]) {
    const { default: model } = await import(`../models/${path}.js`);
    cleanupOriginals.push([model, model.deleteMany]);
    model.deleteMany = async () => ({ deletedCount: 0 });
  }
  originalUserFindById = User.findById;
  originalUserFindOne = User.findOne;
  originalWorkspaceCreate = Workspace.create;
  originalWorkspaceFind = Workspace.find;
  originalWorkspaceFindById = Workspace.findById;
  originalWorkspaceInvitationDeleteMany = WorkspaceInvitation.deleteMany;
  originalProjectDeleteMany = Project.deleteMany;
  originalWorkspaceInvitationCreate = WorkspaceInvitation.create;
  originalWorkspaceInvitationFind = WorkspaceInvitation.find;
  originalWorkspaceInvitationFindOne = WorkspaceInvitation.findOne;
  originalWorkspaceInvitationUpdateMany = WorkspaceInvitation.updateMany;
  originalMongooseStartSession = mongoose.startSession;
  originalNotificationCreate = Notification.create;

  User.findById = async (userId) => users.get(userId.toString()) ?? null;
  User.findOne = async ({ email }) =>
    [...users.values()].find((user) => user.email === email) ?? null;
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
  Workspace.findById = (workspaceId) =>
    createQuery(
      () => workspaces.get((workspaceId?._id ?? workspaceId).toString()) ?? null,
    );
  WorkspaceInvitation.create = async (data) => {
    const duplicate = [...invitations.values()].find(
      (invitation) =>
        idsMatch(invitation.workspace, data.workspace) &&
        invitation.email === data.email &&
        invitation.status === "pending",
    );
    if (duplicate) {
      const error = new Error("Duplicate pending invitation");
      error.code = 11000;
      throw error;
    }

    invitationSequence += 1;
    return makeInvitation({
      id: new mongoose.Types.ObjectId().toString(),
      ...data,
      workspace: data.workspace.toString(),
      invitedBy: data.invitedBy.toString(),
    });
  };
  WorkspaceInvitation.findOne = (filter) =>
    createQuery((state) => {
      const invitation = [...invitations.values()].find((candidate) =>
        invitationMatches(candidate, filter),
      );
      return invitation && state.populate
        ? populateInvitation(invitation, state.populate)
        : invitation ?? null;
    });
  WorkspaceInvitation.find = (filter) =>
    createQuery((state) => {
      const results = [...invitations.values()].filter((invitation) =>
        invitationMatches(invitation, filter),
      );
      if (state.sort?.createdAt) {
        results.sort(
          (left, right) =>
            (left.createdAt - right.createdAt) * state.sort.createdAt,
        );
      }
      return state.populate
        ? results.map((invitation) =>
            populateInvitation(invitation, state.populate),
          )
        : results;
    });
  WorkspaceInvitation.updateMany = async (filter, update) => {
    let modifiedCount = 0;
    for (const invitation of invitations.values()) {
      if (!invitationMatches(invitation, filter)) continue;
      Object.assign(invitation, update.$set ?? update);
      modifiedCount += 1;
    }
    return { modifiedCount };
  };
  WorkspaceInvitation.deleteMany = async (filter) => {
    let deletedCount = 0;
    for (const [id, invitation] of invitations) {
      if (!invitationMatches(invitation, filter)) continue;
      invitations.delete(id);
      deletedCount += 1;
    }
    return { deletedCount };
  };
  Project.deleteMany = async () => ({ deletedCount: 0 });
  Notification.create = async (data) => {
    const notification = { _id: new mongoose.Types.ObjectId().toString(), ...data };
    eventNotifications.push(notification);
    return notification;
  };
  mongoose.startSession = async () => ({
    async withTransaction(callback) {
      await callback();
    },
    async endSession() {},
  });

  const app = express();
  app.use(express.json());
  app.use("/api-v1/workspaces", workspaceRoutes);
  app.use("/api-v1/invitations", invitationRoutes);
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
  invitations.clear();
  invitationSequence = 0;
  eventNotifications.length = 0;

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
  mongoose.connection.transaction = originalTransaction;
  for (const [model, original] of cleanupOriginals) model.deleteMany = original;
  User.findById = originalUserFindById;
  User.findOne = originalUserFindOne;
  Workspace.create = originalWorkspaceCreate;
  Workspace.find = originalWorkspaceFind;
  Workspace.findById = originalWorkspaceFindById;
  WorkspaceInvitation.deleteMany = originalWorkspaceInvitationDeleteMany;
  Project.deleteMany = originalProjectDeleteMany;
  WorkspaceInvitation.create = originalWorkspaceInvitationCreate;
  WorkspaceInvitation.find = originalWorkspaceInvitationFind;
  WorkspaceInvitation.findOne = originalWorkspaceInvitationFindOne;
  WorkspaceInvitation.updateMany = originalWorkspaceInvitationUpdateMany;
  mongoose.startSession = originalMongooseStartSession;
  Notification.create = originalNotificationCreate;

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

const createInvitation = async ({
  userId = IDS.owner,
  email = "user-15@example.com",
  role = "member",
} = {}) =>
  apiRequest(
    "POST",
    `/api-v1/workspaces/${IDS.workspace}/invitations`,
    { userId, body: { email, role } },
  );

const invitationTokenFrom = (result) =>
  result.body.invitationUrl.split("/").at(-1);

test("owner creates admin, member, and viewer invitations with hashed tokens", async () => {
  makeWorkspace();

  for (const [email, role] of [
    ["admin-invite@example.com", "admin"],
    ["member-invite@example.com", "member"],
    ["viewer-invite@example.com", "viewer"],
  ]) {
    const result = await createInvitation({ email, role });
    assert.equal(result.status, 201);
    assert.equal(result.body.invitation.role, role);
    assert.equal(result.body.invitation.tokenHash, undefined);
    assert.match(result.body.invitationUrl, /\/invitations\/[a-f0-9]{64}$/);

    const rawToken = invitationTokenFrom(result);
    const stored = [...invitations.values()].find(
      (invitation) => invitation.email === email,
    );
    assert.notEqual(stored.tokenHash, rawToken);
    assert.equal(stored.tokenHash.length, 64);
  }
  assert.equal(eventNotifications.length, 0);
});

test("registered invitees receive an in-app invitation without blocking email invitations", async () => {
  makeWorkspace();
  const registered = await createInvitation({ email: "user-15@example.com", role: "viewer" });
  assert.equal(registered.status, 201);
  assert.equal(eventNotifications.length, 1);
  assert.equal(eventNotifications[0].recipient, IDS.outsider);
  assert.equal(eventNotifications[0].type, "workspace-invitation");
  assert.equal(eventNotifications[0].link, new URL(registered.body.invitationUrl).pathname);
});

test("admin creates member and viewer invitations but cannot invite an admin", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.admin, role: "admin" },
    ],
  });

  for (const role of ["member", "viewer"]) {
    const result = await createInvitation({
      userId: IDS.admin,
      email: `${role}@example.com`,
      role,
    });
    assert.equal(result.status, 201);
  }

  const forbidden = await createInvitation({
    userId: IDS.admin,
    email: "another-admin@example.com",
    role: "admin",
  });
  assert.equal(forbidden.status, 403);
});

test("member and viewer cannot create invitations", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.member, role: "member" },
      { user: IDS.viewer, role: "viewer" },
    ],
  });

  for (const userId of [IDS.member, IDS.viewer]) {
    const result = await createInvitation({ userId });
    assert.equal(result.status, 403);
  }
});

test("existing workspace member cannot be invited", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.member, role: "member" },
    ],
  });

  const result = await createInvitation({ email: "USER-13@EXAMPLE.COM" });
  assert.equal(result.status, 409);
  assert.match(result.body.message, /already a member/i);
});

test("duplicate pending workspace invitation is rejected", async () => {
  makeWorkspace();

  const first = await createInvitation({ email: "duplicate@example.com" });
  const duplicate = await createInvitation({ email: "DUPLICATE@example.com" });

  assert.equal(first.status, 201);
  assert.equal(duplicate.status, 409);
  assert.equal(invitations.size, 1);
});

test("pending invitations are scoped to their workspace", async () => {
  makeWorkspace();
  makeWorkspace({
    id: IDS.secondWorkspace,
    owner: IDS.admin,
    members: [{ user: IDS.admin, role: "owner" }],
    name: "Operations",
  });
  makeInvitation({ id: IDS.invitation, workspace: IDS.workspace });
  makeInvitation({
    id: IDS.secondInvitation,
    workspace: IDS.secondWorkspace,
    email: "other@example.com",
  });

  const result = await apiRequest(
    "GET",
    `/api-v1/workspaces/${IDS.workspace}/invitations`,
    { userId: IDS.owner },
  );

  assert.equal(result.status, 200);
  assert.equal(result.body.invitations.length, 1);
  assert.equal(result.body.invitations[0].email, "user-15@example.com");
});

test("ordinary members cannot list workspace invitations", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.member, role: "member" },
    ],
  });

  const result = await apiRequest(
    "GET",
    `/api-v1/workspaces/${IDS.workspace}/invitations`,
    { userId: IDS.member },
  );
  assert.equal(result.status, 403);
});

test("owner revokes a pending workspace invitation", async () => {
  makeWorkspace();
  const created = await createInvitation({ email: "revoke@example.com" });
  const invitationId = created.body.invitation._id;

  const result = await apiRequest(
    "DELETE",
    `/api-v1/workspaces/${IDS.workspace}/invitations/${invitationId}`,
    { userId: IDS.owner },
  );

  assert.equal(result.status, 200);
  assert.equal(invitations.get(invitationId).status, "revoked");
});

test("matching-email user accepts an invitation exactly once", async () => {
  makeWorkspace();
  const created = await createInvitation();
  const token = invitationTokenFrom(created);

  const accepted = await apiRequest(
    "POST",
    `/api-v1/invitations/${token}/accept`,
    { userId: IDS.outsider },
  );
  const reused = await apiRequest(
    "POST",
    `/api-v1/invitations/${token}/accept`,
    { userId: IDS.outsider },
  );

  assert.equal(accepted.status, 200);
  assert.equal(reused.status, 409);
  assert.equal(
    workspaces
      .get(IDS.workspace)
      .members.filter((member) => idsMatch(member.user, IDS.outsider)).length,
    1,
  );
  assert.equal([...invitations.values()][0].status, "accepted");
  const acceptedNotifications = eventNotifications.filter(
    (notification) => notification.type === "invitation-accepted",
  );
  assert.equal(acceptedNotifications.length, 1);
  assert.equal(idsMatch(acceptedNotifications[0].recipient, IDS.owner), true);
});

test("mismatched email cannot accept an invitation", async () => {
  makeWorkspace();
  const created = await createInvitation();

  const result = await apiRequest(
    "POST",
    `/api-v1/invitations/${invitationTokenFrom(created)}/accept`,
    { userId: IDS.viewer },
  );

  assert.equal(result.status, 403);
  assert.equal(workspaces.get(IDS.workspace).members.length, 1);
});

test("expired invitation cannot be accepted", async () => {
  makeWorkspace();
  const created = await createInvitation({ email: "user-15@example.com" });
  [...invitations.values()][0].expiresAt = new Date(Date.now() - 1_000);

  const result = await apiRequest(
    "POST",
    `/api-v1/invitations/${invitationTokenFrom(created)}/accept`,
    { userId: IDS.outsider },
  );

  assert.equal(result.status, 410);
  assert.equal([...invitations.values()][0].status, "expired");
});

test("revoked invitation cannot be accepted", async () => {
  makeWorkspace();
  const created = await createInvitation();
  [...invitations.values()][0].status = "revoked";

  const result = await apiRequest(
    "POST",
    `/api-v1/invitations/${invitationTokenFrom(created)}/accept`,
    { userId: IDS.outsider },
  );

  assert.equal(result.status, 410);
  assert.equal(workspaces.get(IDS.workspace).members.length, 1);
});

test("owner changes any non-owner member role", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.member, role: "member" },
    ],
  });

  const result = await apiRequest(
    "PATCH",
    `/api-v1/workspaces/${IDS.workspace}/members/${IDS.member}/role`,
    { userId: IDS.owner, body: { role: "admin" } },
  );

  assert.equal(result.status, 200);
  assert.equal(
    getWorkspaceRoleForTest(workspaces.get(IDS.workspace), IDS.member),
    "admin",
  );
  assert.equal(eventNotifications.length, 1);
  assert.equal(eventNotifications[0].type, "member-role-changed");
  assert.equal(eventNotifications[0].recipient, IDS.member);
  assert.match(eventNotifications[0].message, /member to admin/);
});

test("owner removes a non-owner member", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.admin, role: "admin" },
    ],
  });

  const result = await apiRequest(
    "DELETE",
    `/api-v1/workspaces/${IDS.workspace}/members/${IDS.admin}`,
    { userId: IDS.owner },
  );

  assert.equal(result.status, 200);
  assert.equal(getWorkspaceRoleForTest(workspaces.get(IDS.workspace), IDS.admin), null);
  assert.equal(eventNotifications.length, 1);
  assert.equal(eventNotifications[0].type, "member-removed");
  assert.equal(eventNotifications[0].recipient, IDS.admin);
  assert.equal(eventNotifications[0].link, undefined);
});

test("admin manages member and viewer roles and removal", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.admin, role: "admin" },
      { user: IDS.member, role: "member" },
      { user: IDS.viewer, role: "viewer" },
    ],
  });

  const roleResult = await apiRequest(
    "PATCH",
    `/api-v1/workspaces/${IDS.workspace}/members/${IDS.member}/role`,
    { userId: IDS.admin, body: { role: "viewer" } },
  );
  const removeResult = await apiRequest(
    "DELETE",
    `/api-v1/workspaces/${IDS.workspace}/members/${IDS.viewer}`,
    { userId: IDS.admin },
  );

  assert.equal(roleResult.status, 200);
  assert.equal(removeResult.status, 200);
  assert.equal(getWorkspaceRoleForTest(workspaces.get(IDS.workspace), IDS.member), "viewer");
  assert.equal(getWorkspaceRoleForTest(workspaces.get(IDS.workspace), IDS.viewer), null);
});

test("admin cannot modify another admin", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.admin, role: "admin" },
      { user: IDS.outsider, role: "admin" },
    ],
  });

  const updateResult = await apiRequest(
    "PATCH",
    `/api-v1/workspaces/${IDS.workspace}/members/${IDS.outsider}/role`,
    { userId: IDS.admin, body: { role: "member" } },
  );
  const removeResult = await apiRequest(
    "DELETE",
    `/api-v1/workspaces/${IDS.workspace}/members/${IDS.outsider}`,
    { userId: IDS.admin },
  );

  assert.equal(updateResult.status, 403);
  assert.equal(removeResult.status, 403);
});

test("admin cannot promote a member to admin", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.admin, role: "admin" },
      { user: IDS.member, role: "member" },
    ],
  });

  const result = await apiRequest(
    "PATCH",
    `/api-v1/workspaces/${IDS.workspace}/members/${IDS.member}/role`,
    { userId: IDS.admin, body: { role: "admin" } },
  );

  assert.equal(result.status, 403);
  assert.equal(getWorkspaceRoleForTest(workspaces.get(IDS.workspace), IDS.member), "member");
});

test("workspace owner cannot be demoted or removed", async () => {
  makeWorkspace();

  const updateResult = await apiRequest(
    "PATCH",
    `/api-v1/workspaces/${IDS.workspace}/members/${IDS.owner}/role`,
    { userId: IDS.owner, body: { role: "member" } },
  );
  const removeResult = await apiRequest(
    "DELETE",
    `/api-v1/workspaces/${IDS.workspace}/members/${IDS.owner}`,
    { userId: IDS.owner },
  );

  assert.equal(updateResult.status, 403);
  assert.equal(removeResult.status, 403);
  assert.equal(getWorkspaceRoleForTest(workspaces.get(IDS.workspace), IDS.owner), "owner");
});

test("ordinary member cannot remove another workspace member", async () => {
  makeWorkspace({
    members: [
      { user: IDS.owner, role: "owner" },
      { user: IDS.member, role: "member" },
      { user: IDS.viewer, role: "viewer" },
    ],
  });

  const result = await apiRequest(
    "DELETE",
    `/api-v1/workspaces/${IDS.workspace}/members/${IDS.viewer}`,
    { userId: IDS.member },
  );

  assert.equal(result.status, 403);
  assert.equal(getWorkspaceRoleForTest(workspaces.get(IDS.workspace), IDS.viewer), "viewer");
});
