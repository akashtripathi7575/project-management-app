import type { Config } from "@react-router/dev/config";
import { vercelPreset } from "@vercel/react-router/vite";

export default {
  // Config options...
  // Server-side render by default, to enable SPA mode set this to `false`
  ssr: true,
  // Native Node/Docker builds keep their existing server entry point.
  presets: process.env.VERCEL === "1" ? [vercelPreset()] : [],
} satisfies Config;
