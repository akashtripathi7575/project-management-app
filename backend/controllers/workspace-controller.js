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
    if (handleWorkspaceWriteError(error, res)) return;

    console.error("Create workspace error:", error);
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
    console.error("Get workspaces error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

const getWorkspace = async (req, res) => {
  try {
    await populateWorkspaceUsers(req.workspace);
    res.status(200).json({ workspace: req.workspace });
  } catch (error) {
    console.error("Get workspace error:", error);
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
    if (handleWorkspaceWriteError(error, res)) return;

    console.error("Update workspace error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

const deleteWorkspace = async (req, res) => {
  try {
    await req.workspace.deleteOne();
    await WorkspaceInvitation.deleteMany({ workspace: req.workspace._id });
    await Project.deleteMany({ workspace: req.workspace._id });
    res.status(200).json({ message: "Workspace deleted successfully." });
  } catch (error) {
    console.error("Delete workspace error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

const getWorkspaceMembers = async (req, res) => {
  try {
    await populateWorkspaceUsers(req.workspace);
    res.status(200).json({ members: req.workspace.members });
  } catch (error) {
    console.error("Get workspace members error:", error);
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
