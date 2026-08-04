import mongoose from "mongoose";
import Project from "../models/project.js";
import Workspace from "../models/workspace.js";

const loadProjectWorkspace = async (req, res, next) => {
  const { projectId } = req.params;
  if (!mongoose.isValidObjectId(projectId)) {
    return res.status(400).json({ message: "Invalid project ID." });
  }

  try {
    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ message: "Project not found." });

    const workspace = await Workspace.findById(project.workspace);
    if (!workspace) return res.status(404).json({ message: "Workspace not found." });

    req.project = project;
    req.workspace = workspace;
    next();
  } catch (error) {
    next(error);
  }
};

export { loadProjectWorkspace };
