import mongoose from "mongoose";

const TASK_STATUSES = ["todo", "in-progress", "review", "done"];
const TASK_PRIORITIES = ["low", "medium", "high", "critical"];
const TASK_ORDER_GAP = 1024;

const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
    completed: { type: Boolean, default: false, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    createdAt: { type: Date, default: Date.now, required: true },
    completedAt: { type: Date, default: null },
  },
  { _id: true },
);

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 3000, default: "" },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    status: { type: String, enum: TASK_STATUSES, default: "todo", required: true },
    priority: { type: String, enum: TASK_PRIORITIES, default: "medium", required: true },
    assignees: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    dueDate: { type: Date, default: null },
    labels: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
      default: [],
      validate: {
        validator: (labels) => labels.length <= 10 && new Set(labels).size === labels.length,
        message: "Tasks may have up to 10 unique labels.",
      },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    order: { type: Number, required: true, default: TASK_ORDER_GAP, min: 0 },
    subtasks: { type: [subtaskSchema], default: [] },
  },
  { timestamps: true, optimisticConcurrency: true },
);

taskSchema.index({ project: 1, status: 1, order: 1, _id: 1 });
taskSchema.index({ workspace: 1, status: 1, createdAt: -1 });
taskSchema.index({ workspace: 1, assignees: 1, status: 1, dueDate: 1 });
taskSchema.index({ project: 1, priority: 1, dueDate: 1 });
taskSchema.index({ dueDate: 1, status: 1 });

const Task = mongoose.model("Task", taskSchema);

export { TASK_ORDER_GAP, TASK_PRIORITIES, TASK_STATUSES };
export default Task;
