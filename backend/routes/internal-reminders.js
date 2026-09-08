import { createHash, timingSafeEqual } from "node:crypto";
import express from "express";
import { runDueReminders } from "../libs/run-due-reminders.js";

export function createReminderRouter({ run = runDueReminders, secret = () => process.env.REMINDER_TRIGGER_SECRET } = {}) {
  const router = express.Router();
  let running = false;
  router.all("/reminders", async (req, res) => {
    const expected = secret();
    const authorization = req.headers.authorization;
    // Hash to equal lengths before constant-time comparison; no secret in URLs.
    if (!expected || typeof authorization !== "string" || authorization.length > 256 ||
      !timingSafeEqual(createHash("sha256").update(authorization).digest(), createHash("sha256").update(`Bearer ${expected}`).digest())) {
      return res.status(404).json({ message: "Not found." });
    }
    if (req.method !== "POST") return res.status(404).json({ message: "Not found." });
    if (Object.keys(req.query).length || !req.body || Array.isArray(req.body) ||
      Object.keys(req.body).some((key) => key !== "dryRun") ||
      (req.body.dryRun !== undefined && typeof req.body.dryRun !== "boolean")) {
      return res.status(400).json({ message: "Invalid request." });
    }
    if (running) return res.status(409).json({ message: "Reminder run already active." });
    running = true;
    try {
      const result = await run({ dryRun: req.body.dryRun ?? false });
      return res.json({ ok: true, ...result });
    } catch (error) {
      console.error("Reminder trigger failed:", error?.name, error?.code);
      return res.status(503).json({ message: "Reminder run failed." });
    } finally { running = false; }
  });
  return router;
}

export default createReminderRouter();
