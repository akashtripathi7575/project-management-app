import mongoose from "mongoose";
import Task from "../models/task.js";
import TaskComment from "../models/task-comment.js";
import TaskActivity from "../models/task-activity.js";
import Notification from "../models/notification.js";
import Project from "../models/project.js";
import { getProjectProgress } from "./task-controller.js";

const projectPopulation = [
  { path: "createdBy", select: "name email profilePicture" },
  { path: "workspace", select: "name color" },
];

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const handleProjectWriteError = (error, res) => {
  if (error?.name === "ValidationError") {
    res.status(400).json({ message: error.message });
    return true;
  }
  return false;
};

const createProject = async (req, res) => {
  try {
    const project = await Project.create({
      ...req.body,
      deadline: req.body.deadline || null,
      workspace: req.workspace._id,
      createdBy: req.user._id,
    });
    await project.populate(projectPopulation);

    res.status(201).json({ message: "Project created successfully.", project });
  } catch (error) {
    if (handleProjectWriteError(error, res)) return;
    console.error("Create project error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const listProjects = async (req, res) => {
  try {
    const filter = { workspace: req.workspace._id };
    filter.status = req.query.status || { $ne: "archived" };
    if (req.query.search) {
      const search = new RegExp(escapeRegExp(req.query.search.trim()), "i");
      filter.$or = [{ name: search }, { description: search }];
    }

    const sortField = req.query.sort === "deadline" ? "deadline" : "createdAt";
    const sortDirection = req.query.order === "asc" ? 1 : -1;
    const projects = await Project.find(filter)
      .sort({ [sortField]: sortDirection, _id: sortDirection })
      .populate(projectPopulation);

    if (req.query.status === "archived") {
      const counts = await Task.aggregate([
        { $match: { project: { $in: projects.map((project) => project._id) }, workspace: req.workspace._id } },
        { $group: { _id: "$project", totalTasks: { $sum: 1 }, completedTasks: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } } } },
      ]);
      const byProject = new Map(counts.map((entry) => [entry._id.toString(), entry]));
      return res.status(200).json({ projects: projects.map((project) => {
        const { totalTasks = 0, completedTasks = 0 } = byProject.get(project._id.toString()) ?? {};
        return { ...project.toObject(), totalTasks, completedTasks, progress: totalTasks ? Math.round(completedTasks / totalTasks * 100) : 0 };
      }) });
    }
    res.status(200).json({ projects });
  } catch (error) {
    console.error("List projects error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const getProject = async (req, res) => {
  try {
    await req.project.populate(projectPopulation);
    const progress = await getProjectProgress(req.project._id);
    res.status(200).json({ project: { ...req.project.toObject(), ...progress } });
  } catch (error) {
    console.error("Get project error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const updateProject = async (req, res) => {
  try {
    for (const field of ["name", "description", "status", "deadline", "color"]) {
      if (req.body[field] !== undefined) {
        req.project[field] = field === "deadline" ? req.body[field] || null : req.body[field];
      }
    }
    await req.project.save();
    await req.project.populate(projectPopulation);
    res.status(200).json({ message: "Project updated successfully.", project: req.project });
  } catch (error) {
    if (handleProjectWriteError(error, res)) return;
    console.error("Update project error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const deleteProject = async (req, res) => {
  try {
    await mongoose.connection.transaction(async (session) => {
      const filter = { project: req.project._id, workspace: req.workspace._id };
      await TaskComment.deleteMany(filter, { session });
      await TaskActivity.deleteMany(filter, { session });
      await Task.deleteMany(filter, { session });
      await Notification.deleteMany({ "relatedEntity.project": req.project._id, workspace: req.workspace._id }, { session });
      await req.project.deleteOne({ session });
    });
    res.status(200).json({ message: "Project deleted successfully." });
  } catch (error) {
    console.error("Delete project error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

export { createProject, deleteProject, getProject, listProjects, updateProject };
