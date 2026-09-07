import mongoose from "mongoose";

const WORKSPACE_ROLES = ["owner", "admin", "member", "viewer"];
const DEFAULT_WORKSPACE_COLOR = "#3B82F6";
const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const workspaceMemberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: WORKSPACE_ROLES,
      default: "member",
      required: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { _id: false },
);

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    color: {
      type: String,
      trim: true,
      default: DEFAULT_WORKSPACE_COLOR,
      validate: {
        validator: (value) => HEX_COLOR_PATTERN.test(value),
        message: "Workspace color must be a valid hex color.",
      },
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    members: {
      type: [workspaceMemberSchema],
      required: true,
      validate: [
        {
          validator: (members) => members.length > 0,
          message: "A workspace must have at least one member.",
        },
        {
          validator: (members) => {
            const memberIds = members.map((member) => member.user.toString());
            return new Set(memberIds).size === memberIds.length;
          },
          message: "A user cannot appear more than once in workspace members.",
        },
        {
          validator(members) {
            if (!this.owner) return false;

            const ownerId = this.owner.toString();
            const ownerMembers = members.filter(
              (member) =>
                member.role === "owner" && member.user.toString() === ownerId,
            );
            const mismatchedOwners = members.some(
              (member) =>
                member.role === "owner" && member.user.toString() !== ownerId,
            );

            return ownerMembers.length === 1 && !mismatchedOwners;
          },
          message: "The workspace owner must be the only owner-role member.",
        },
      ],
    },
  },
  { timestamps: true, optimisticConcurrency: true },
);

workspaceSchema.index({ "members.user": 1 });
workspaceSchema.index(
  { owner: 1, name: 1 },
  {
    unique: true,
    collation: { locale: "en", strength: 2 },
    name: "unique_workspace_name_per_owner",
  },
);

const Workspace = mongoose.model("Workspace", workspaceSchema);

export {
  DEFAULT_WORKSPACE_COLOR,
  HEX_COLOR_PATTERN,
  WORKSPACE_ROLES,
};
export default Workspace;
