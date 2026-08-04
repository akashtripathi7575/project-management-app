import express from "express";

import authRoutes from "./auth.js";
import userRoutes from "./user.js";
import workspaceRoutes from "./workspace.js";

const router = express.Router();

router.use("/auth", authRoutes);
router.use("/user", userRoutes);
router.use("/workspaces", workspaceRoutes);

export default router;
