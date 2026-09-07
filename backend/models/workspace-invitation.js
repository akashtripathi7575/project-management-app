import mongoose from "mongoose";

const INVITATION_ROLES = ["admin", "member", "viewer"];
const INVITATION_STATUSES = ["pending", "accepted", "revoked", "expired"];
const INVITATION_TTL_DAYS = 7;

const normalizeEmail = (email) => email.trim().toLowerCase();

const workspaceInvitationSchema = new mongoose.Schema(
  {
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      set: normalizeEmail,
    },
    role: {
      type: String,
      enum: INVITATION_ROLES,
      required: true,
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: INVITATION_STATUSES,
      default: "pending",
      required: true,
      index: true,
    },
    acceptedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    acceptedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, optimisticConcurrency: true },
);

workspaceInvitationSchema.index(
  { workspace: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "pending" },
    name: "one_pending_invitation_per_workspace_email",
  },
);

const WorkspaceInvitation = mongoose.model(
  "WorkspaceInvitation",
  workspaceInvitationSchema,
);

export {
  INVITATION_ROLES,
  INVITATION_STATUSES,
  INVITATION_TTL_DAYS,
  normalizeEmail,
};
export default WorkspaceInvitation;
