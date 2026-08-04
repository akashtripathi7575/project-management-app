import mongoose from "mongoose";

const PROJECT_STATUSES = ["active", "on-hold", "completed", "archived"];
const DEFAULT_PROJECT_COLOR = "#3B82F6";
const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    workspace: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: "active",
      required: true,
    },
    deadline: {
      type: Date,
      default: null,
    },
    color: {
      type: String,
      trim: true,
      default: DEFAULT_PROJECT_COLOR,
      validate: {
        validator: (value) => HEX_COLOR_PATTERN.test(value),
        message: "Project color must be a valid hex color.",
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

projectSchema.index({ workspace: 1, createdAt: -1 });
projectSchema.index({ workspace: 1, status: 1, createdAt: -1 });
projectSchema.index({ workspace: 1, deadline: 1 });
projectSchema.index({ workspace: 1, name: 1 });

const Project = mongoose.model("Project", projectSchema);

export { DEFAULT_PROJECT_COLOR, PROJECT_STATUSES };
export default Project;
