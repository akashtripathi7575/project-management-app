import "dotenv/config";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import morgan from "morgan";
import { validateEnvironment } from "./libs/production-config.js";
try { validateEnvironment(); }
catch (error) { console.error("Invalid server configuration:", error.message); process.exit(1); }
if (process.argv.includes("--check-config")) { console.log("Server configuration valid."); process.exit(0); }
const { default: routes } = await import("./routes/index.js");

const app = express();
const port = Number(process.env.PORT) || 5000;

app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

app.disable("x-powered-by");
app.use(morgan(":method :status :response-time ms"));
app.use((req, res, next) => { res.set("X-Content-Type-Options", "nosniff"); res.set("Cache-Control", "no-store"); next(); });

app.use(express.json({ limit: "100kb" }));
app.get("/health", (req, res) => res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({ ready: mongoose.connection.readyState === 1 }));

app.get("/", (req, res) => {
  res.status(200).json({ message: "Welcome to the FlowDesk API!" });
});

app.use("/api-v1", routes);

//error handling middleware
app.use((err, req, res, next) => {
  console.error("Request failed:", err.name);
  if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON body." });
  if (err.type === "entity.too.large") return res.status(413).json({ message: "Request body too large." });
  res.status(500).json({
    message: "Internal server error",
  });
});

app.use((req, res) => {
  res.status(404).json({
    message: "Route not found",
  });
});

const startServer = async () => {
  try {
    validateEnvironment();
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    const topology = await mongoose.connection.db.admin().command({ hello: 1 });
    if (!topology.setName && topology.msg !== "isdbgrid") throw new Error("ReplicaSetRequired");
    console.log("Connected to transaction-capable MongoDB");

    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    if (process.argv.includes("--check-startup")) { await mongoose.disconnect(); console.log("Production startup check passed."); return; }
    const server = app.listen(port, () => {
      console.log(`Server is running on port ${port}`);
    });
    server.on("error", async (error) => { console.error("Server listen failed:", error.code); await mongoose.disconnect(); process.exit(1); });
    const shutdown = () => {
      server.close(async () => { await mongoose.disconnect(); process.exit(0); });
      setTimeout(() => process.exit(1), 10000).unref();
    };
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
  } catch (error) {
    console.error("Server startup failed:", error.name, error.code ?? "Check database connectivity, replica-set support and indexes.");
    await mongoose.disconnect();
    process.exitCode = 1;
  }
};

startServer();
