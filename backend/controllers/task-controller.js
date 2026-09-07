import mongoose from "mongoose";
import TaskComment from "../models/task-comment.js";
import TaskActivity from "../models/task-activity.js";
import Notification from "../models/notification.js";
import Task, { TASK_ORDER_GAP } from "../models/task.js";
import { idsMatch } from "../middleware/workspace-auth.js";
import { recordTaskActivity } from "../libs/task-activity.js";
import {
  notifyTaskAssigned,
  notifyTaskStatusChanged,
} from "../libs/notification-events.js";

const taskPopulation = [
  { path: "assignees", select: "name email profilePicture" },
  { path: "createdBy", select: "name email profilePicture" },
  { path: "project", select: "name color status" },
  { path: "subtasks.createdBy", select: "name email profilePicture" },
];

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const normalizeLabels = (labels = []) => [...new Set(labels.map((label) => label.trim().toLowerCase()).filter(Boolean))];
const toIsoDate = (value) => value ? new Date(value).toISOString() : null;
const MIN_ORDER_GAP = 0.000001;
const workspaceMemberIds = (workspace) => new Set(workspace.members.map((member) => (member.user?._id ?? member.user).toString()));

const validateAssignees = (workspace, assignees = []) => {
  const memberIds = workspaceMemberIds(workspace);
  return assignees.every((assignee) => memberIds.has(assignee.toString()));
};

const handleTaskWriteError = (error, res) => {
  if (error?.name === "ValidationError") {
    res.status(400).json({ message: error.message });
    return true;
  }
  return false;
};

const createTask = async (req, res) => {
  try {
    if (!validateAssignees(req.workspace, req.body.assignees)) {
      return res.status(400).json({ message: "Only workspace members may be assigned to a task." });
    }

    const lastTask = await Task.findOne({ project: req.project._id, status: req.body.status ?? "todo" })
      .sort({ order: -1, _id: -1 })
      .select("order");
    const task = await Task.create({
      ...req.body,
      labels: normalizeLabels(req.body.labels),
      dueDate: req.body.dueDate || null,
      project: req.project._id,
      workspace: req.workspace._id,
      createdBy: req.user._id,
      order: req.body.order ?? ((lastTask?.order ?? 0) + TASK_ORDER_GAP),
    });
    await task.populate(taskPopulation);
    await recordTaskActivity({ task, actor: req.user._id, action: "task_created" });
    await notifyTaskAssigned({
      task,
      actor: req.user._id,
      recipients: task.assignees,
      eventKey: "created",
    });
    res.status(201).json({ message: "Task created successfully.", task });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    if (handleTaskWriteError(error, res)) return;
    console.error("Create task error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const buildTaskFilter = (req, base) => {
  const filter = { ...base };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;
  if (req.query.assignee && !filter.assignees) filter.assignees = req.query.assignee;
  if (req.query.includeCompleted === "false") filter.status = filter.status ?? { $ne: "done" };
  if (req.query.dueFrom || req.query.dueTo) {
    filter.dueDate = {};
    if (req.query.dueFrom) filter.dueDate.$gte = new Date(req.query.dueFrom);
    if (req.query.dueTo) filter.dueDate.$lte = new Date(req.query.dueTo);
  }
  if (req.query.search) {
    const search = new RegExp(escapeRegExp(req.query.search.trim()), "i");
    filter.$or = [{ title: search }, { description: search }, { labels: search }];
  }
  return filter;
};

const taskSort = (req) => {
  const field = ["dueDate", "createdAt", "priority"].includes(req.query.sort) ? req.query.sort : "order";
  const direction = req.query.order === "desc" ? -1 : 1;
  return { [field]: direction, _id: direction };
};

const listProjectTasks = async (req, res) => {
  try {
    const tasks = await Task.find(buildTaskFilter(req, { project: req.project._id, workspace: req.workspace._id }))
      .sort(taskSort(req))
      .populate(taskPopulation);
    res.status(200).json({ tasks });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("List project tasks error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const getTask = async (req, res) => {
  try {
    await req.task.populate(taskPopulation);
    res.status(200).json({ task: req.task });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Get task error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const updateTask = async (req, res) => {
  try {
    if (req.body.assignees && !validateAssignees(req.workspace, req.body.assignees)) {
      return res.status(400).json({ message: "Only workspace members may be assigned to a task." });
    }
    const before = {
      status: req.task.status,
      priority: req.task.priority,
      assignees: req.task.assignees.map((assignee) => assignee.toString()).sort(),
      dueDate: toIsoDate(req.task.dueDate),
    };
    for (const field of ["title", "description", "status", "priority", "assignees", "dueDate", "labels", "order"]) {
      if (req.body[field] !== undefined) {
        if (field === "dueDate") req.task[field] = req.body[field] || null;
        else if (field === "labels") req.task[field] = normalizeLabels(req.body[field]);
        else req.task[field] = req.body[field];
      }
    }
    await req.task.save();
    const activity = [];
    if (before.status !== req.task.status) activity.push(recordTaskActivity({ task: req.task, actor: req.user._id, action: "status_changed", metadata: { before: before.status, after: req.task.status } }));
    if (before.priority !== req.task.priority) activity.push(recordTaskActivity({ task: req.task, actor: req.user._id, action: "priority_changed", metadata: { before: before.priority, after: req.task.priority } }));
    const afterAssignees = req.task.assignees.map((assignee) => assignee.toString()).sort();
    const previousAssignees = new Set(before.assignees);
    const newlyAssigned = req.task.assignees.filter(
      (assignee) => !previousAssignees.has(assignee.toString()),
    );
    if (before.assignees.join(",") !== afterAssignees.join(",")) activity.push(recordTaskActivity({ task: req.task, actor: req.user._id, action: "assignees_changed", metadata: { before: before.assignees, after: afterAssignees } }));
    const afterDueDate = toIsoDate(req.task.dueDate);
    if (before.dueDate !== afterDueDate) activity.push(recordTaskActivity({ task: req.task, actor: req.user._id, action: "due_date_changed", metadata: { before: before.dueDate, after: afterDueDate } }));
    await Promise.all(activity);
    if (newlyAssigned.length > 0) {
      await notifyTaskAssigned({
        task: req.task,
        actor: req.user._id,
        recipients: newlyAssigned,
        eventKey: `v${req.task.__v}`,
      });
    }
    if (before.status !== req.task.status) {
      await notifyTaskStatusChanged({
        task: req.task,
        actor: req.user._id,
        previousStatus: before.status,
      });
    }
    await req.task.populate(taskPopulation);
    res.status(200).json({ message: "Task updated successfully.", task: req.task });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    if (handleTaskWriteError(error, res)) return;
    console.error("Update task error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const normalizeTaskColumn = async (req, status, tasks) => {
  for (const [index, task] of tasks.entries()) {
    const nextOrder = (index + 1) * TASK_ORDER_GAP;
    if (task.order === nextOrder) continue;
    task.order = nextOrder;
    await task.save();
  }
};

const calculateTaskOrder = async (req, status) => {
  const tasks = await Task.find({
    project: req.project._id,
    workspace: req.workspace._id,
    status,
    _id: { $ne: req.task._id },
  }).sort({ order: 1, _id: 1 });
  const previousId = req.body.previousTaskId ?? null;
  const nextId = req.body.nextTaskId ?? null;

  if (!previousId && !nextId) return req.body.order ?? TASK_ORDER_GAP;

  const findIndex = (taskId) => tasks.findIndex((task) => idsMatch(task._id, taskId));
  let previousIndex = previousId ? findIndex(previousId) : -1;
  let nextIndex = nextId ? findIndex(nextId) : -1;
  if ((previousId && previousIndex < 0) || (nextId && nextIndex < 0)) {
    const error = new Error("Task position references must belong to the target column.");
    error.status = 400;
    throw error;
  }
  if (previousId && nextId && nextIndex !== previousIndex + 1) {
    const error = new Error("Task position references must be adjacent and ordered.");
    error.status = 400;
    throw error;
  }

  let previous = previousIndex >= 0 ? tasks[previousIndex] : null;
  let next = nextIndex >= 0 ? tasks[nextIndex] : null;
  const needsNormalization =
    (previous && next && next.order - previous.order <= MIN_ORDER_GAP) ||
    (!previous && next && next.order <= MIN_ORDER_GAP);

  if (needsNormalization) {
    await normalizeTaskColumn(req, status, tasks);
    previousIndex = previousId ? findIndex(previousId) : -1;
    nextIndex = nextId ? findIndex(nextId) : -1;
    previous = previousIndex >= 0 ? tasks[previousIndex] : null;
    next = nextIndex >= 0 ? tasks[nextIndex] : null;
  }

  if (previous && next) return previous.order + (next.order - previous.order) / 2;
  if (previous) return previous.order + TASK_ORDER_GAP;
  return next ? next.order / 2 : TASK_ORDER_GAP;
};

const moveTask = async (req, res) => {
  try {
    if (req.task.__v !== req.body.version) {
      return res.status(409).json({ message: "This task changed since it was loaded. Refresh and try again." });
    }
    const previousStatus = req.task.status;
    req.task.status = req.body.status;
    req.task.order = await calculateTaskOrder(req, req.body.status);
    await req.task.save();
    if (previousStatus !== req.task.status) {
      await recordTaskActivity({ task: req.task, actor: req.user._id, action: "status_changed", metadata: { before: previousStatus, after: req.task.status } });
      await notifyTaskStatusChanged({
        task: req.task,
        actor: req.user._id,
        previousStatus,
      });
    }
    await req.task.populate(taskPopulation);
    res.status(200).json({ message: "Task moved successfully.", task: req.task });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    if (handleTaskWriteError(error, res)) return;
    if (error?.name === "VersionError") {
      return res.status(409).json({ message: "This task changed during the move. Refresh and try again." });
    }
    if (error?.status) return res.status(error.status).json({ message: error.message });
    console.error("Move task error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const deleteTask = async (req, res) => {
  try {
    await mongoose.connection.transaction(async (session) => {
      const filter = { task: req.task._id, workspace: req.workspace._id };
      await TaskComment.deleteMany(filter, { session });
      await TaskActivity.deleteMany(filter, { session });
      await Notification.deleteMany({ "relatedEntity.task": req.task._id, workspace: req.workspace._id }, { session });
      await req.task.deleteOne({ session });
    });
    res.status(200).json({ message: "Task deleted successfully." });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Delete task error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const listMyTasks = async (req, res) => {
  try {
    const tasks = await Task.find(buildTaskFilter(req, { workspace: req.workspace._id, assignees: req.user._id }))
      .sort(taskSort(req))
      .populate(taskPopulation);
    res.status(200).json({ tasks });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("List my tasks error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const getProjectProgress = async (projectId) => {
  const [result] = await Task.aggregate([
    { $match: { project: projectId } },
    { $group: { _id: null, total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } } } },
  ]);
  const total = result?.total ?? 0;
  return { totalTasks: total, completedTasks: result?.completed ?? 0, progress: total ? Math.round((result.completed / total) * 100) : 0 };
};

export { createTask, deleteTask, getProjectProgress, getTask, listMyTasks, listProjectTasks, moveTask, updateTask };
