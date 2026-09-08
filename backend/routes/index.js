import express from "express";

import authRoutes from "./auth.js";
import invitationRoutes from "./invitation.js";
import userRoutes from "./user.js";
import workspaceRoutes from "./workspace.js";
import projectRoutes from "./project.js";
import taskRoutes from "./task.js";
import notificationRoutes from "./notification.js";
import reminderRoutes from "./internal-reminders.js";

const router = express.Router();

router.use("/auth", authRoutes);
router.use("/invitations", invitationRoutes);
router.use("/user", userRoutes);
router.use("/workspaces", workspaceRoutes);
router.use("/projects", projectRoutes);
router.use("/tasks", taskRoutes);
router.use("/notifications", notificationRoutes);
router.use("/internal", reminderRoutes);

export default router;
