import mongoose from "mongoose";

const TASK_ACTIVITY_TYPES = [
  "task_created",
  "status_changed",
  "priority_changed",
  "assignees_changed",
  "due_date_changed",
  "comment_added",
  "subtask_completed",
];

const taskActivitySchema = new mongoose.Schema(
  {
    task: { type: mongoose.Schema.Types.ObjectId, ref: "Task", required: true, index: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, enum: TASK_ACTIVITY_TYPES, required: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

taskActivitySchema.index({ task: 1, createdAt: -1, _id: -1 });
taskActivitySchema.index({ workspace: 1, actor: 1, createdAt: -1 });

const TaskActivity = mongoose.model("TaskActivity", taskActivitySchema);
export { TASK_ACTIVITY_TYPES };
export default TaskActivity;
