import mongoose from "mongoose";
import Workspace, { WORKSPACE_ROLES } from "../models/workspace.js";

const WORKSPACE_PERMISSIONS = Object.freeze({
  owner: Object.freeze({
    read: true,
    manageContent: true,
    manageMembers: true,
    manageSettings: true,
    deleteWorkspace: true,
    readProjects: true,
    createProjects: true,
    updateProjects: true,
    deleteProjects: true,
  }),
  admin: Object.freeze({
    read: true,
    manageContent: true,
    manageMembers: true,
    manageSettings: true,
    deleteWorkspace: false,
    readProjects: true,
    createProjects: true,
    updateProjects: true,
    deleteProjects: true,
  }),
  member: Object.freeze({
    read: true,
    manageContent: true,
    manageMembers: false,
    manageSettings: false,
    deleteWorkspace: false,
    readProjects: true,
    createProjects: true,
    updateProjects: true,
    deleteProjects: false,
  }),
  viewer: Object.freeze({
    read: true,
    manageContent: false,
    manageMembers: false,
    manageSettings: false,
    deleteWorkspace: false,
    readProjects: true,
    createProjects: false,
    updateProjects: false,
    deleteProjects: false,
  }),
});

const WORKSPACE_INVITATION_ROLES = Object.freeze(["admin", "member", "viewer"]);

const canInviteWorkspaceRole = (actorRole, invitedRole) => {
  if (!WORKSPACE_INVITATION_ROLES.includes(invitedRole)) return false;
  if (actorRole === "owner") return true;
  return actorRole === "admin" && ["member", "viewer"].includes(invitedRole);
};

const canManageWorkspaceInvitation = (actorRole, invitedRole) =>
  actorRole === "owner" ||
  (actorRole === "admin" && ["member", "viewer"].includes(invitedRole));

const canManageWorkspaceMember = (actorRole, targetRole, nextRole = null) => {
  if (targetRole === "owner" || nextRole === "owner") return false;

  if (actorRole === "owner") {
    return nextRole === null || WORKSPACE_INVITATION_ROLES.includes(nextRole);
  }

  if (actorRole !== "admin" || !["member", "viewer"].includes(targetRole)) {
    return false;
  }

  return nextRole === null || ["member", "viewer"].includes(nextRole);
};

const getReferencedId = (value) => value?._id ?? value;

const idsMatch = (left, right) =>
  Boolean(left && right) &&
  getReferencedId(left).toString() === getReferencedId(right).toString();

const getWorkspaceMembership = (workspace, userId) =>
  workspace?.members?.find((member) => idsMatch(member.user, userId)) ?? null;

const getWorkspaceRole = (workspace, userId) =>
  getWorkspaceMembership(workspace, userId)?.role ?? null;

const hasWorkspaceRole = (workspace, userId, allowedRoles) => {
  const role = getWorkspaceRole(workspace, userId);
  return Boolean(role && allowedRoles.includes(role));
};

const loadWorkspace = async (req, res, next) => {
  const { workspaceId } = req.params;

  if (!mongoose.isValidObjectId(workspaceId)) {
    return res.status(400).json({ message: "Invalid workspace ID." });
  }

  try {
    const workspace = await Workspace.findById(workspaceId);

    if (!workspace) {
      return res.status(404).json({ message: "Workspace not found." });
    }

    req.workspace = workspace;
    next();
  } catch (error) {
    next(error);
  }
};

const requireWorkspaceRoles = (allowedRoles) => (req, res, next) => {
  if (!req.workspace || !req.user) {
    return res.status(500).json({ message: "Workspace authorization unavailable." });
  }

  const role = getWorkspaceRole(req.workspace, req.user._id);

  if (!role) {
    return res
      .status(403)
      .json({ message: "You do not have access to this workspace." });
  }

  if (!allowedRoles.includes(role)) {
    return res
      .status(403)
      .json({ message: "You do not have permission to perform this action." });
  }

  req.workspaceRole = role;
  next();
};

const requireWorkspaceMember = requireWorkspaceRoles(WORKSPACE_ROLES);
const requireWorkspaceAdmin = requireWorkspaceRoles(["owner", "admin"]);
const requireWorkspaceContentManager = requireWorkspaceRoles(["owner", "admin", "member"]);
const requireWorkspaceOwner = requireWorkspaceRoles(["owner"]);

export {
  WORKSPACE_PERMISSIONS,
  WORKSPACE_INVITATION_ROLES,
  canInviteWorkspaceRole,
  canManageWorkspaceInvitation,
  canManageWorkspaceMember,
  getWorkspaceMembership,
  getWorkspaceRole,
  hasWorkspaceRole,
  idsMatch,
  loadWorkspace,
  requireWorkspaceAdmin,
  requireWorkspaceContentManager,
  requireWorkspaceMember,
  requireWorkspaceOwner,
  requireWorkspaceRoles,
};
