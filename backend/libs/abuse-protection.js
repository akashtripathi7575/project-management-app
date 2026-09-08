import { createHash } from "node:crypto";
import { RateLimiterMemory } from "rate-limiter-flexible";
import ipaddr from "ipaddr.js";

// One Render Free instance: no paid API or external rate-limit store.
// Keys expire in memory and reset on restart. Never trust arbitrary forwarded IPs.
export function clientKey(req, render = process.env.RENDER === "true") {
  const candidate = render ? req.headers?.["true-client-ip"] : req.socket?.remoteAddress;
  if (typeof candidate !== "string" || !ipaddr.isValid(candidate)) throw new Error("ClientIpUnavailable");
  const address = ipaddr.process(candidate);
  // Group IPv6 clients by /64 to resist simple address rotation.
  return address.kind() === "ipv6" ? address.parts.slice(0, 4).join(":") : address.toString();
}

export function createAbuseProtection() {
  const ipLimit = new RateLimiterMemory({ points: 30, duration: 60 });
  const accountLimit = new RateLimiterMemory({ points: 10, duration: 900 });
  const emailLimit = new RateLimiterMemory({ points: 5, duration: 3600 });
  const decision = (kind) => ({
    conclusion: kind,
    isDenied: () => kind === "DENY",
    isErrored: () => kind === "ERROR",
    reason: { isRateLimit: () => kind === "DENY", isEmail: () => false, isBot: () => false },
  });
  return {
    async protect(req, { email } = {}) {
      try {
        await ipLimit.consume(clientKey(req));
        if (typeof email === "string") {
          const key = createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
          await accountLimit.consume(key);
          if (["/register", "/forgot-password", "/resend-verification"].includes(req.path)) await emailLimit.consume(key);
        }
        return decision("ALLOW");
      } catch (error) {
        return decision(typeof error?.msBeforeNext === "number" ? "DENY" : "ERROR");
      }
    },
  };
}

export default createAbuseProtection();
