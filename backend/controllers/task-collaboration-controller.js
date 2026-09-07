import mongoose from "mongoose";
import TaskComment from "../models/task-comment.js";
import TaskActivity from "../models/task-activity.js";
import { recordTaskActivity } from "../libs/task-activity.js";
import { idsMatch } from "../middleware/workspace-auth.js";
import { notifyTaskCommentAdded } from "../libs/notification-events.js";

const authorPopulation = { path: "author", select: "name email profilePicture" };
const actorPopulation = { path: "actor", select: "name email profilePicture" };

const findSubtask = (task, subtaskId) => task.subtasks.id(subtaskId);

const addSubtask = async (req, res) => {
  try {
    req.task.subtasks.push({ title: req.body.title, createdBy: req.user._id });
    await req.task.save();
    await req.task.populate({ path: "subtasks.createdBy", select: "name email profilePicture" });
    res.status(201).json({ message: "Subtask created successfully.", subtask: req.task.subtasks.at(-1) });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    if (error?.name === "ValidationError") return res.status(400).json({ message: error.message });
    console.error("Add subtask error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const updateSubtask = async (req, res) => {
  const subtask = findSubtask(req.task, req.params.subtaskId);
  if (!subtask) return res.status(404).json({ message: "Subtask not found." });
  const wasCompleted = subtask.completed;
  if (req.body.title !== undefined) subtask.title = req.body.title;
  if (req.body.completed !== undefined) {
    subtask.completed = req.body.completed;
    subtask.completedAt = req.body.completed ? subtask.completedAt ?? new Date() : null;
  }
  try {
    await req.task.save();
    if (!wasCompleted && subtask.completed) {
      await recordTaskActivity({ task: req.task, actor: req.user._id, action: "subtask_completed", metadata: { subtaskId: subtask._id, title: subtask.title } });
    }
    await req.task.populate({ path: "subtasks.createdBy", select: "name email profilePicture" });
    res.status(200).json({ message: "Subtask updated successfully.", subtask: findSubtask(req.task, req.params.subtaskId) });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    if (error?.name === "ValidationError") return res.status(400).json({ message: error.message });
    console.error("Update subtask error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const deleteSubtask = async (req, res) => {
  const subtask = findSubtask(req.task, req.params.subtaskId);
  if (!subtask) return res.status(404).json({ message: "Subtask not found." });
  subtask.deleteOne();
  try {
    await req.task.save();
    res.status(200).json({ message: "Subtask deleted successfully." });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Delete subtask error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const listTaskComments = async (req, res) => {
  try {
    const comments = await TaskComment.find({ task: req.task._id, workspace: req.workspace._id }).sort({ createdAt: 1, _id: 1 }).populate(authorPopulation);
    res.status(200).json({ comments });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("List task comments error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const createTaskComment = async (req, res) => {
  try {
    const comment = await TaskComment.create({ task: req.task._id, project: req.project._id, workspace: req.workspace._id, author: req.user._id, body: req.body.body });
    await comment.populate(authorPopulation);
    await recordTaskActivity({ task: req.task, actor: req.user._id, action: "comment_added", metadata: { commentId: comment._id } });
    await notifyTaskCommentAdded({
      task: req.task,
      comment,
      actor: req.user._id,
    });
    res.status(201).json({ message: "Comment added successfully.", comment });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    if (error?.name === "ValidationError") return res.status(400).json({ message: error.message });
    console.error("Create task comment error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const loadScopedComment = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.commentId)) {
    res.status(400).json({ message: "Invalid comment ID." });
    return null;
  }
  const comment = await TaskComment.findById(req.params.commentId);
  if (!comment || !idsMatch(comment.task, req.task._id) || !idsMatch(comment.workspace, req.workspace._id)) {
    res.status(404).json({ message: "Comment not found." });
    return null;
  }
  return comment;
};

const updateTaskComment = async (req, res) => {
  try {
    const comment = await loadScopedComment(req, res);
    if (!comment) return;
    if (!idsMatch(comment.author, req.user._id)) return res.status(403).json({ message: "You may edit only your own comments." });
    comment.body = req.body.body;
    comment.editedAt = new Date();
    await comment.save();
    await comment.populate(authorPopulation);
    res.status(200).json({ message: "Comment updated successfully.", comment });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    if (error?.name === "ValidationError") return res.status(400).json({ message: error.message });
    console.error("Update task comment error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const deleteTaskComment = async (req, res) => {
  try {
    const comment = await loadScopedComment(req, res);
    if (!comment) return;
    const mayModerate = ["owner", "admin"].includes(req.workspaceRole);
    if (!mayModerate && !idsMatch(comment.author, req.user._id)) return res.status(403).json({ message: "You may delete only your own comments." });
    await comment.deleteOne();
    res.status(200).json({ message: "Comment deleted successfully." });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Delete task comment error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const listTaskActivity = async (req, res) => {
  try {
    const activity = await TaskActivity.find({ task: req.task._id, workspace: req.workspace._id }).sort({ createdAt: -1, _id: -1 }).populate(actorPopulation);
    res.status(200).json({ activity });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("List task activity error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

export { addSubtask, createTaskComment, deleteSubtask, deleteTaskComment, listTaskActivity, listTaskComments, updateSubtask, updateTaskComment };
