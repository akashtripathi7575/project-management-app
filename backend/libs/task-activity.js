import TaskActivity from "../models/task-activity.js";

const recordTaskActivity = ({ task, actor, action, metadata = {} }) =>
  TaskActivity.create({
    task: task._id,
    project: task.project?._id ?? task.project,
    workspace: task.workspace?._id ?? task.workspace,
    actor,
    action,
    metadata,
  });

export { recordTaskActivity };
