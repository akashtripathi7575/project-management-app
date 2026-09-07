import "dotenv/config";
import "../models/workspace.js";
import "../models/project.js";
import Notification from "../models/notification.js";
import { cleanupExpiredTokens } from "../libs/token-cleanup.js";
import mongoose from "mongoose";
import { generateDueSoonNotifications } from "../libs/due-notification-service.js";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const hours = args.filter((value) => value !== "--dry-run");
const reminderWindowHours = Number(hours[0] ?? process.env.REMINDER_WINDOW_HOURS ?? 24);
if (hours.length > 1 || !Number.isFinite(reminderWindowHours) || reminderWindowHours <= 0 || reminderWindowHours > 8760) {
  console.error("Usage: npm run notifications:due -- [1..8760 hours] [--dry-run]"); process.exit(1);
}

if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is required to generate due-soon notifications.");
  process.exitCode = 1;
} else {
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000, autoIndex: !dryRun, autoCreate: !dryRun });
    if (!dryRun) await Notification.init();
    if (!dryRun) console.log(JSON.stringify({ event: "token-cleanup", ...await cleanupExpiredTokens() }));
    const result = await generateDueSoonNotifications({ reminderWindowHours, strict: true, dryRun });
    console.log(JSON.stringify({ event: "due-scan-complete", ...result }));
  } catch (error) {
    console.error("Due-soon notification scan failed.", {
      name: error?.name,
      code: error?.code,
    });
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
