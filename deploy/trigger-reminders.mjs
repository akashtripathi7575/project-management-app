import { setTimeout as delay } from "node:timers/promises";

// No npm install, database credentials, curl verbosity, or tokens in URLs/logs.
const base = new URL(process.env.FLOWDESK_BACKEND_URL);
const secret = process.env.REMINDER_TRIGGER_SECRET;
if (base.protocol !== "https:" || base.origin !== process.env.FLOWDESK_BACKEND_URL ||
    !base.hostname.endsWith(".onrender.com") || base.username || base.password) {
  throw new Error("FLOWDESK_BACKEND_URL must be the exact HTTPS onrender.com backend origin.");
}
if (!secret || !/^[a-f0-9]{64,128}$/.test(secret)) throw new Error("Configure REMINDER_TRIGGER_SECRET in GitHub Actions Secrets.");
const body = JSON.stringify({ dryRun: process.env.REMINDER_DRY_RUN === "true" });
let completed = false;
for (let attempt = 1; attempt <= 3; attempt++) {
  let response;
  try {
    response = await fetch(`${base.origin}/api-v1/internal/reminders`, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(150000),
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body,
    });
  } catch { console.log(`Attempt ${attempt}: backend connection delayed or interrupted.`); }
  if (response?.ok) {
    const result = await response.json();
    if (result.ok !== true) throw new Error("Unexpected reminder response.");
    // Print only known aggregate fields, never an arbitrary remote response.
    console.log(JSON.stringify({ ok: true, tasksScanned: result.tasksScanned, notificationsCreated: result.notificationsCreated, dryRun: result.dryRun === true }));
    completed = true; break;
  }
  if (response && ![409, 429, 502, 503, 504].includes(response.status)) {
    throw new Error(`Reminder trigger rejected (HTTP ${response.status}). Check configuration.`);
  }
  if (attempt < 3) await delay(20000);
}
if (!completed) throw new Error("Reminder run did not complete after bounded retries. Check backend logs.");
