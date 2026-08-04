import mongoose from "mongoose";
import Project from "../models/project.js";
import Task from "../models/task.js";
import Workspace from "../models/workspace.js";
import { idsMatch } from "./workspace-auth.js";

const loadTaskWorkspace = async (req, res, next) => {
  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) {
    return res.status(400).json({ message: "Invalid task ID." });
  }

  try {
    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ message: "Task not found." });

    const project = await Project.findById(task.project);
    if (!project || !idsMatch(project.workspace, task.workspace)) {
      return res.status(404).json({ message: "Task project not found." });
    }

    const workspace = await Workspace.findById(project.workspace);
    if (!workspace) return res.status(404).json({ message: "Workspace not found." });

    req.task = task;
    req.project = project;
    req.workspace = workspace;
    next();
  } catch (error) {
    next(error);
  }
};

const requireTaskDeletePermission = (req, res, next) => {
  if (["owner", "admin"].includes(req.workspaceRole)) return next();
  if (req.workspaceRole === "member" && idsMatch(req.task.createdBy, req.user._id)) return next();
  return res.status(403).json({ message: "You do not have permission to delete this task." });
};

export { loadTaskWorkspace, requireTaskDeletePermission };
