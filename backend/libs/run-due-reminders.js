import "../models/workspace.js";
import "../models/project.js";
import Notification from "../models/notification.js";
import { cleanupExpiredTokens } from "./token-cleanup.js";
import { generateDueSoonNotifications } from "./due-notification-service.js";

export async function runDueReminders({ dryRun = false, reminderWindowHours = Number(process.env.REMINDER_WINDOW_HOURS || 24) } = {}) {
  if (!dryRun) {
    await Notification.init();
    console.log(JSON.stringify({ event: "token-cleanup", ...await cleanupExpiredTokens() }));
  }
  const result = await generateDueSoonNotifications({ reminderWindowHours, dryRun, strict: true });
  console.log(JSON.stringify({ event: "due-scan-complete", ...result }));
  return result;
}
