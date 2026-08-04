import express from "express";
import { validateRequest } from "zod-express-middleware";
import { deleteTask, getTask, moveTask, updateTask } from "../controllers/task-controller.js";
import { moveTaskSchema, taskIdParamSchema, updateTaskSchema } from "../libs/validate-schema.js";
import authenticate from "../middleware/auth.js";
import { loadTaskWorkspace, requireTaskDeletePermission } from "../middleware/task-auth.js";
import { requireWorkspaceContentManager, requireWorkspaceMember } from "../middleware/workspace-auth.js";

const router = express.Router();

router.get("/:taskId", authenticate, validateRequest({ params: taskIdParamSchema }), loadTaskWorkspace, requireWorkspaceMember, getTask);
router.patch("/:taskId", authenticate, validateRequest({ params: taskIdParamSchema, body: updateTaskSchema }), loadTaskWorkspace, requireWorkspaceContentManager, updateTask);
router.patch("/:taskId/move", authenticate, validateRequest({ params: taskIdParamSchema, body: moveTaskSchema }), loadTaskWorkspace, requireWorkspaceContentManager, moveTask);
router.delete("/:taskId", authenticate, validateRequest({ params: taskIdParamSchema }), loadTaskWorkspace, requireWorkspaceMember, requireTaskDeletePermission, deleteTask);

export default router;
