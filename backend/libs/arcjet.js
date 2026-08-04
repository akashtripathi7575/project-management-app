import arcjet, { shield, detectBot, tokenBucket, validateEmail } from "@arcjet/node";
import { isSpoofedBot } from "@arcjet/inspect";


const arcjetClient = arcjet({
  // Get your site key from https://app.arcjet.com and set it as an environment
  // variable rather than hard coding.
  key: process.env.ARCJET_KEY,
  rules: [
    // Shield protects your app from common attacks e.g. SQL injection
    shield({ mode: "LIVE" }),
    // Create a bot detection rule
    detectBot({
      mode: "DRY_RUN", // Set to "LIVE" in production
      allow: [
        "CATEGORY:SEARCH_ENGINE",
        //"CATEGORY:MONITOR",
        //"CATEGORY:PREVIEW",
      ],
    }),
    validateEmail({
      mode: "LIVE", // will block requests. Use "DRY_RUN" to log only
      // block disposable, invalid, and email addresses with no MX records
      deny: ["DISPOSABLE", "INVALID", "NO_MX_RECORDS"],
    }),
    // Create a token bucket rate limit. Other algorithms are supported.
    tokenBucket({
      mode: "LIVE",
      // Tracked by IP address by default, but this can be customized
      // See https://docs.arcjet.com/fingerprints
      //characteristics: ["ip.src"],
      refillRate: 5, // Refill 5 tokens per interval
      interval: 10, // Refill every 10 seconds
      capacity: 10, // Bucket capacity of 10 tokens
    }),
  ],
});

// Keep the security client behind a small adapter so authentication can be
// tested without making network requests to Arcjet.
const aj = {
  protect: (...args) => arcjetClient.protect(...args),
};

export default aj;
