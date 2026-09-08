export const requiresEmailVerification = () => process.env.NODE_ENV === "production" || process.env.REQUIRE_EMAIL_VERIFICATION === "true";

export function validateEnvironment(env = process.env) {
  const required = ["MONGODB_URI", "JWT_SECRET", "FRONTEND_URL"];
  if (env.NODE_ENV === "production") required.push("RESEND_API", "EMAIL_FROM");
  for (const name of required) if (!env[name]) throw new Error(`${name} is required.`);
  if (env.PORT && (!/^\d+$/.test(env.PORT) || Number(env.PORT) < 1 || Number(env.PORT) > 65535)) throw new Error("PORT must be between 1 and 65535.");
  if (env.REQUIRE_EMAIL_VERIFICATION && !["true", "false"].includes(env.REQUIRE_EMAIL_VERIFICATION)) throw new Error("REQUIRE_EMAIL_VERIFICATION must be true or false.");
  if (env.REMINDER_WINDOW_HOURS && (!Number.isFinite(Number(env.REMINDER_WINDOW_HOURS)) || Number(env.REMINDER_WINDOW_HOURS) <= 0 || Number(env.REMINDER_WINDOW_HOURS) > 8760)) throw new Error("REMINDER_WINDOW_HOURS must be between 0 and 8760 hours.");
  const url = new URL(env.FRONTEND_URL);
  if (!["http:", "https:"].includes(url.protocol) || url.origin !== env.FRONTEND_URL || url.username || url.password) {
    throw new Error("FRONTEND_URL must be an origin without a path or trailing slash.");
  }
  if (env.NODE_ENV === "production") {
    if (url.protocol !== "https:") throw new Error("Production FRONTEND_URL must use HTTPS.");
    if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) throw new Error("Production FRONTEND_URL must be public.");
    if (env.JWT_SECRET.length < 32 || /replace|example/i.test(env.JWT_SECRET)) throw new Error("Use a random JWT_SECRET of at least 32 characters.");
    if (env.EMAIL_FROM.includes("resend.dev") || /[\r\n]/.test(env.EMAIL_FROM) || !/(?:^|<)[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+>?$/.test(env.EMAIL_FROM)) throw new Error("EMAIL_FROM must use a valid address on your verified sending domain.");
    if (!env.REMINDER_TRIGGER_SECRET || !/^[a-f0-9]{64,128}$/.test(env.REMINDER_TRIGGER_SECRET) || env.REMINDER_TRIGGER_SECRET === env.JWT_SECRET) throw new Error("REMINDER_TRIGGER_SECRET must be a dedicated random 64-128 character hexadecimal secret.");
  }
}
