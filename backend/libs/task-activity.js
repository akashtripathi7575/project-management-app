import TaskActivity from "../models/task-activity.js";

const recordTaskActivity = async ({ task, actor, action, metadata = {} }) => {
  try { return await TaskActivity.create({
    task: task._id,
    project: task.project?._id ?? task.project,
    workspace: task.workspace?._id ?? task.workspace,
    actor,
    action,
    metadata,
  }); } catch (error) {
    console.error("Task activity write failed:", { name: error.name, code: error.code });
    return null;
  }
};

export { recordTaskActivity };
