import Task from "../models/task.js";
import { createNotifications } from "./notification-service.js";

const DEFAULT_REMINDER_WINDOW_HOURS = 24;

const generateDueSoonNotifications = async ({
  reminderWindowHours = DEFAULT_REMINDER_WINDOW_HOURS,
  now = new Date(),
  strict = false,
  dryRun = false,
} = {}) => {
  if (!Number.isFinite(reminderWindowHours) || reminderWindowHours <= 0 || reminderWindowHours > 8760) {
    throw new RangeError("Reminder window must be a positive number of hours.");
  }

  const windowEnd = new Date(now.getTime() + reminderWindowHours * 60 * 60 * 1000);
  const tasks = await Task.find({
    status: { $ne: "done" },
    dueDate: { $gt: now, $lte: windowEnd },
    assignees: { $exists: true, $ne: [] },
  }).populate([{ path: "workspace", select: "members" }, { path: "project", select: "status" }]);

  let notificationsCreated = 0;
  let eligibleRecipients = 0;
  for (const task of tasks) {
    if (!task.workspace?.members || !task.project || task.project.status === "archived") continue;
    const activeMemberIds = new Set(
      task.workspace.members.map((member) => (member.user?._id ?? member.user).toString()),
    );
    const recipients = task.assignees.filter((assignee) =>
      activeMemberIds.has((assignee?._id ?? assignee).toString()),
    );
    eligibleRecipients += new Set(recipients.map((value) => (value?._id ?? value).toString())).size;
    if (dryRun) continue;
    const created = await createNotifications({
      recipients,
      strict,
      workspace: task.workspace._id,
      type: "task-due-soon",
      title: "Task due soon",
      message: `“${task.title}” is due within ${reminderWindowHours} hours.`,
      link: `/dashboard/tasks/${task._id}`,
      relatedEntity: { task: task._id, project: task.project._id ?? task.project },
      deduplicationKey: `task-due-soon:${task._id}:${reminderWindowHours}h`,
    });
    notificationsCreated += created.length;
  }

  return { tasksScanned: tasks.length, notificationsCreated, ...(dryRun ? { eligibleRecipients, dryRun } : {}) };
};

export { DEFAULT_REMINDER_WINDOW_HOURS, generateDueSoonNotifications };
