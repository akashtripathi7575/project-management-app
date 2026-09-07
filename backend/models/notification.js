import mongoose from "mongoose";

const NOTIFICATION_TYPES = [
  "task-assigned",
  "task-status-changed",
  "comment-added",
  "workspace-invitation",
  "invitation-accepted",
  "member-role-changed",
  "member-removed",
  "task-due-soon",
];

const relatedEntitySchema = new mongoose.Schema(
  {
    task: { type: mongoose.Schema.Types.ObjectId, ref: "Task" },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project" },
    comment: { type: mongoose.Schema.Types.ObjectId, ref: "TaskComment" },
    invitation: { type: mongoose.Schema.Types.ObjectId, ref: "WorkspaceInvitation" },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { _id: false },
);

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      default: null,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 500,
    },
    link: {
      type: String,
      trim: true,
      maxlength: 500,
      validate: { validator: (value) => value == null || (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") && ![...value].some((char) => char.charCodeAt(0) <= 32)), message: "Notification links must be internal paths." },
      default: null,
    },
    relatedEntity: {
      type: relatedEntitySchema,
      default: undefined,
    },
    isDeleted: { type: Boolean, default: false },
    isRead: {
      type: Boolean,
      default: false,
      required: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    deduplicationKey: {
      type: String,
      trim: true,
      maxlength: 200,
      default: undefined,
    },
  },
  { timestamps: true },
);

notificationSchema.index({ recipient: 1, createdAt: -1, _id: -1 });
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1, _id: -1 });
notificationSchema.index({ recipient: 1, type: 1, createdAt: -1, _id: -1 });
notificationSchema.index(
  { recipient: 1, deduplicationKey: 1 },
  {
    unique: true,
    partialFilterExpression: { deduplicationKey: { $type: "string" } },
    name: "unique_notification_deduplication_key_per_recipient",
  },
);

const Notification = mongoose.model("Notification", notificationSchema);

export { NOTIFICATION_TYPES };
export default Notification;
