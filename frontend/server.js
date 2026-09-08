import express from "express";
import { createRequestHandler } from "@react-router/express";

// The stock serve CLI logs full request URLs, including email/invitation tokens.
const app = express();
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be between 1 and 65535.");
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({ "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY" });
  res.on("finish", () => console.log(`${req.method} ${res.statusCode}`));
  next();
});
app.get("/health", (req, res) => res.json({ ready: true }));
app.use("/assets", express.static("build/client/assets", { immutable: true, maxAge: "1y" }));
app.use(express.static("build/client", { maxAge: "1h", index: false }));
app.use((req, res, next) => {
  // SSR supplies these headers itself; the adapter appends duplicate values if
  // they were already set by Express. Static files/health retain the above headers.
  for (const header of ["Referrer-Policy", "X-Content-Type-Options", "X-Frame-Options"]) res.removeHeader(header);
  next();
});
app.use(createRequestHandler({ build: await import("./build/server/index.js"), mode: "production" }));
app.use((error, req, res, next) => {
  console.error("Frontend request failed:", error.name);
  if (res.headersSent) return res.end();
  res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY" });
  res.status(500).send("Service unavailable.");
});
const server = app.listen(port, process.env.HOST || "0.0.0.0", () => console.log(`Frontend listening on port ${port}`));
server.on("error", (error) => { console.error("Frontend listen failed:", error.code); process.exit(1); });
for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
});
