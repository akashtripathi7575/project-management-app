import mongoose from "mongoose";
import Task from "../models/task.js";
import TaskComment from "../models/task-comment.js";
import TaskActivity from "../models/task-activity.js";
import Notification from "../models/notification.js";
import Workspace from "../models/workspace.js";
import WorkspaceInvitation from "../models/workspace-invitation.js";
import Project from "../models/project.js";

const workspaceUserPopulation = [
  { path: "owner", select: "name email profilePicture" },
  { path: "members.user", select: "name email profilePicture" },
];

const populateWorkspaceUsers = (workspace) =>
  workspace.populate(workspaceUserPopulation);

const handleWorkspaceWriteError = (error, res) => {
  if (error?.code === 11000) {
    res.status(409).json({
      message: "You already own a workspace with this name.",
    });
    return true;
  }

  if (error?.name === "ValidationError") {
    res.status(400).json({ message: error.message });
    return true;
  }

  return false;
};

const createWorkspace = async (req, res) => {
  try {
    const { name, description, color } = req.body;
    const creatorId = req.user._id;

    const workspace = await Workspace.create({
      name,
      description,
      color,
      owner: creatorId,
      members: [{ user: creatorId, role: "owner" }],
    });

    await populateWorkspaceUsers(workspace);

    res.status(201).json({
      message: "Workspace created successfully.",
      workspace,
    });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    if (handleWorkspaceWriteError(error, res)) return;

    console.error("Create workspace error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const getWorkspaces = async (req, res) => {
  try {
    const workspaces = await Workspace.find({
      "members.user": req.user._id,
    })
      .sort({ updatedAt: -1 })
      .populate(workspaceUserPopulation);

    res.status(200).json({ workspaces });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Get workspaces error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const getWorkspace = async (req, res) => {
  try {
    await populateWorkspaceUsers(req.workspace);
    res.status(200).json({ workspace: req.workspace });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Get workspace error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const updateWorkspace = async (req, res) => {
  try {
    const workspace = req.workspace;
    const allowedFields = ["name", "description", "color"];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        workspace[field] = req.body[field];
      }
    }

    await workspace.save();
    await populateWorkspaceUsers(workspace);

    res.status(200).json({
      message: "Workspace updated successfully.",
      workspace,
    });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    if (handleWorkspaceWriteError(error, res)) return;

    console.error("Update workspace error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const deleteWorkspace = async (req, res) => {
  try {
    await mongoose.connection.transaction(async (session) => {
      const filter = { workspace: req.workspace._id };
      for (const model of [TaskComment, TaskActivity, Task, Notification, WorkspaceInvitation, Project]) await model.deleteMany(filter, { session });
      await req.workspace.deleteOne({ session });
    });
    res.status(200).json({ message: "Workspace deleted successfully." });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Delete workspace error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const getWorkspaceMembers = async (req, res) => {
  try {
    await populateWorkspaceUsers(req.workspace);
    res.status(200).json({ members: req.workspace.members });
  } catch (error) {
    if (error?.name === "VersionError") return res.status(409).json({ message: "This record changed. Refresh and try again." });
    console.error("Get workspace members error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

export {
  createWorkspace,
  deleteWorkspace,
  getWorkspace,
  getWorkspaceMembers,
  getWorkspaces,
  updateWorkspace,
};
