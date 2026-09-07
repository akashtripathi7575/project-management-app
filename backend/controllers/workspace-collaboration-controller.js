import crypto from "node:crypto";
import mongoose from "mongoose";
import WorkspaceInvitation, {
  INVITATION_TTL_DAYS,
  normalizeEmail,
} from "../models/workspace-invitation.js";
import Workspace from "../models/workspace.js";
import User from "../models/user.js";
import { sendWorkspaceInvitationEmail } from "../libs/send-email.js";
import {
  notifyInvitationAccepted,
  notifyMemberRemoved,
  notifyMemberRoleChanged,
  notifyWorkspaceInvitation,
} from "../libs/notification-events.js";
import {
  canInviteWorkspaceRole,
  canManageWorkspaceInvitation,
  canManageWorkspaceMember,
  getWorkspaceMembership,
  idsMatch,
} from "../middleware/workspace-auth.js";

const invitationPopulation = [
  { path: "workspace", select: "name color" },
  { path: "invitedBy", select: "name email profilePicture" },
  { path: "acceptedBy", select: "name email profilePicture" },
];

const workspaceUserPopulation = [
  { path: "owner", select: "name email profilePicture" },
  { path: "members.user", select: "name email profilePicture" },
];

const hashInvitationToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const serializeInvitation = (invitation) => {
  const value = invitation.toObject ? invitation.toObject() : { ...invitation };
  delete value.tokenHash;
  return value;
};

const markExpiredInvitations = (workspaceId, email) => {
  const filter = {
    status: "pending",
    expiresAt: { $lte: new Date() },
  };

  if (workspaceId) filter.workspace = workspaceId;
  if (email) filter.email = email;

  return WorkspaceInvitation.updateMany(filter, { $set: { status: "expired" } });
};

const createWorkspaceInvitation = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const { role } = req.body;

  if (!canInviteWorkspaceRole(req.workspaceRole, role)) {
    return res.status(403).json({
      message: "You do not have permission to invite a user with this role.",
    });
  }

  try {
    await markExpiredInvitations(req.workspace._id, email);

    const existingUser = await User.findOne({ email });
    if (existingUser && getWorkspaceMembership(req.workspace, existingUser._id)) {
      return res.status(409).json({
        message: "This user is already a member of the workspace.",
      });
    }

    const pendingInvitation = await WorkspaceInvitation.findOne({
      workspace: req.workspace._id,
      email,
      status: "pending",
    });

    if (pendingInvitation) {
      return res.status(409).json({
        message: "A pending invitation already exists for this email.",
      });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(
      Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000,
    );
    const invitation = await WorkspaceInvitation.create({
      workspace: req.workspace._id,
      email,
      role,
      invitedBy: req.user._id,
      tokenHash: hashInvitationToken(rawToken),
      expiresAt,
    });

    const invitationUrl = `${process.env.FRONTEND_URL}/invitations/${rawToken}`;
    const emailSent = await sendWorkspaceInvitationEmail({
      email,
      invitationUrl,
      inviterName: req.user.name,
      role,
      workspaceName: req.workspace.name,
      expiresAt,
    });

    if (existingUser) {
      await notifyWorkspaceInvitation({
        invitation,
        recipient: existingUser._id,
        actor: req.user._id,
        workspace: req.workspace,
        rawToken,
      });
    }

    await invitation.populate(invitationPopulation);

    res.status(201).json({
      message: emailSent
        ? "Workspace invitation sent."
        : "Workspace invitation created, but email delivery is unavailable.",
      invitation: serializeInvitation(invitation),
      emailSent,
      ...(process.env.NODE_ENV !== "production" ? { invitationUrl } : {}),
    });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "A pending invitation already exists for this email.",
      });
    }

    console.error("Create workspace invitation error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const listWorkspaceInvitations = async (req, res) => {
  try {
    await markExpiredInvitations(req.workspace._id);
    const invitations = await WorkspaceInvitation.find({
      workspace: req.workspace._id,
      status: "pending",
    })
      .sort({ createdAt: -1 })
      .populate(invitationPopulation);

    res.status(200).json({
      invitations: invitations.map(serializeInvitation),
    });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("List workspace invitations error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const revokeWorkspaceInvitation = async (req, res) => {
  try {
    const invitation = await WorkspaceInvitation.findOne({
      _id: req.params.invitationId,
      workspace: req.workspace._id,
    });

    if (!invitation) {
      return res.status(404).json({ message: "Invitation not found." });
    }

    if (invitation.status !== "pending") {
      return res.status(409).json({
        message: `This invitation is already ${invitation.status}.`,
      });
    }

    if (invitation.expiresAt <= new Date()) {
      invitation.status = "expired";
      await invitation.save();
      return res.status(410).json({ message: "This invitation has expired." });
    }

    if (!canManageWorkspaceInvitation(req.workspaceRole, invitation.role)) {
      return res.status(403).json({
        message: "You do not have permission to revoke this invitation.",
      });
    }

    invitation.status = "revoked";
    await invitation.save();

    res.status(200).json({ message: "Workspace invitation revoked." });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Revoke workspace invitation error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const previewWorkspaceInvitation = async (req, res) => {
  try {
    const invitation = await WorkspaceInvitation.findOne({
      tokenHash: hashInvitationToken(req.params.token),
    }).populate(invitationPopulation);

    if (!invitation) {
      return res.status(404).json({ message: "Invitation not found." });
    }

    if (invitation.status === "pending" && invitation.expiresAt <= new Date()) {
      invitation.status = "expired";
      await invitation.save();
    }

    res.status(200).json({ invitation: serializeInvitation(invitation) });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Preview workspace invitation error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const acceptWorkspaceInvitation = async (req, res) => {
  const tokenHash = hashInvitationToken(req.params.token);
  let session;
  let workspace;
  let acceptedInvitation;
  let rejection;

  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      rejection = undefined;
      acceptedInvitation = undefined;
      const invitation = await WorkspaceInvitation.findOne({ tokenHash })
        .select("+tokenHash")
        .session(session);

      if (!invitation) {
        rejection = { status: 404, message: "Invitation not found." };
        return;
      }

      if (invitation.status !== "pending") {
        rejection = {
          status: invitation.status === "accepted" ? 409 : 410,
          message: `This invitation is already ${invitation.status}.`,
        };
        return;
      }

      if (invitation.expiresAt <= new Date()) {
        invitation.status = "expired";
        await invitation.save({ session });
        rejection = { status: 410, message: "This invitation has expired." };
        return;
      }

      if (normalizeEmail(req.user.email) !== invitation.email) {
        rejection = {
          status: 403,
          message: "Sign in with the email address that received this invitation.",
        };
        return;
      }

      workspace = await Workspace.findById(invitation.workspace).session(session);
      if (!workspace) {
        rejection = { status: 404, message: "Workspace not found." };
        return;
      }

      const inviter = getWorkspaceMembership(workspace, invitation.invitedBy);
      if (!inviter || !canInviteWorkspaceRole(inviter.role, invitation.role)) {
        rejection = { status: 410, message: "The inviter no longer has permission. Request a new invitation." };
        return;
      }

      if (getWorkspaceMembership(workspace, req.user._id)) {
        rejection = {
          status: 409,
          message: "You are already a member of this workspace.",
        };
        return;
      }

      workspace.members.push({
        user: req.user._id,
        role: invitation.role,
        joinedAt: new Date(),
      });
      invitation.status = "accepted";
      invitation.acceptedBy = req.user._id;
      invitation.acceptedAt = new Date();

      await workspace.save({ session });
      await invitation.save({ session });
      acceptedInvitation = invitation;
    });

    if (rejection) {
      return res.status(rejection.status).json({ message: rejection.message });
    }

    await workspace.populate(workspaceUserPopulation);
    await notifyInvitationAccepted({
      invitation: acceptedInvitation,
      workspace,
      actor: req.user,
    });
    res.status(200).json({
      message: "Workspace invitation accepted.",
      workspace,
    });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Accept workspace invitation error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  } finally {
    if (session) await session.endSession();
  }
};

const updateWorkspaceMemberRole = async (req, res) => {
  const membership = getWorkspaceMembership(req.workspace, req.params.memberId);

  if (!membership) {
    return res.status(404).json({ message: "Workspace member not found." });
  }

  if (
    membership.role === "owner" ||
    idsMatch(req.workspace.owner, req.params.memberId)
  ) {
    return res.status(403).json({
      message: "The workspace owner cannot be modified.",
    });
  }

  if (
    !canManageWorkspaceMember(
      req.workspaceRole,
      membership.role,
      req.body.role,
    )
  ) {
    return res.status(403).json({
      message: "You do not have permission to assign this role.",
    });
  }

  try {
    const previousRole = membership.role;
    membership.role = req.body.role;
    await req.workspace.save();
    await req.workspace.populate(workspaceUserPopulation);
    const updatedMembership = getWorkspaceMembership(
      req.workspace,
      req.params.memberId,
    );

    if (previousRole !== req.body.role) {
      await notifyMemberRoleChanged({
        recipient: req.params.memberId,
        actor: req.user._id,
        workspace: req.workspace,
        previousRole,
        nextRole: req.body.role,
      });
    }

    res.status(200).json({
      message: "Workspace member role updated.",
      member: updatedMembership,
    });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Update workspace member role error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const removeWorkspaceMember = async (req, res) => {
  const membership = getWorkspaceMembership(req.workspace, req.params.memberId);

  if (!membership) {
    return res.status(404).json({ message: "Workspace member not found." });
  }

  if (
    membership.role === "owner" ||
    idsMatch(req.workspace.owner, req.params.memberId)
  ) {
    return res.status(403).json({
      message: "The workspace owner cannot be removed.",
    });
  }

  if (!canManageWorkspaceMember(req.workspaceRole, membership.role)) {
    return res.status(403).json({
      message: "You do not have permission to remove this member.",
    });
  }

  try {
    req.workspace.members = req.workspace.members.filter(
      (member) => !idsMatch(member.user, req.params.memberId),
    );
    await req.workspace.save();

    await notifyMemberRemoved({
      recipient: req.params.memberId,
      actor: req.user._id,
      workspace: req.workspace,
    });

    res.status(200).json({ message: "Workspace member removed." });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Remove workspace member error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

export {
  acceptWorkspaceInvitation,
  createWorkspaceInvitation,
  hashInvitationToken,
  listWorkspaceInvitations,
  previewWorkspaceInvitation,
  removeWorkspaceMember,
  revokeWorkspaceInvitation,
  updateWorkspaceMemberRole,
};
