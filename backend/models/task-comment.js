import mongoose from "mongoose";

const taskCommentSchema = new mongoose.Schema(
  {
    task: { type: mongoose.Schema.Types.ObjectId, ref: "Task", required: true, index: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000 },
    editedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

taskCommentSchema.index({ task: 1, createdAt: 1, _id: 1 });
taskCommentSchema.index({ workspace: 1, author: 1, createdAt: -1 });

export default mongoose.model("TaskComment", taskCommentSchema);
