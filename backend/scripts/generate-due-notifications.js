import "dotenv/config";
import mongoose from "mongoose";
import { generateDueSoonNotifications } from "../libs/due-notification-service.js";

const reminderWindowHours = process.argv[2] === undefined ? undefined : Number(process.argv[2]);

if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is required to generate due-soon notifications.");
  process.exitCode = 1;
} else {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const result = await generateDueSoonNotifications({ reminderWindowHours });
    console.log(
      `Due-soon notification scan complete: ${result.tasksScanned} tasks scanned, ${result.notificationsCreated} notifications created.`,
    );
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
