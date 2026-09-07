import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const validateProductionApi = () => {
    const api = process.env.VITE_API_URL || env.VITE_API_URL;
    if (!api) throw new Error("VITE_API_URL is required for production builds.");
    const url = new URL(api);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/api-v1" || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) throw new Error("Production VITE_API_URL must be a public HTTPS API URL ending in /api-v1.");
  };
  return {
  plugins: [
    { name: "flowdesk-production-api", apply: "build", buildStart: validateProductionApi },
    tailwindcss(), reactRouter(), tsconfigPaths(),
  ],
  resolve: {
    dedupe: ["react", "react-dom"],
  },
  optimizeDeps: {
    include: ["@dnd-kit/core", "@dnd-kit/sortable", "@dnd-kit/utilities"],
  },
}; });
