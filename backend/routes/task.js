import express from "express";
import { validateRequest } from "zod-express-middleware";
import { deleteTask, getTask, moveTask, updateTask } from "../controllers/task-controller.js";
import { addSubtask, createTaskComment, deleteSubtask, deleteTaskComment, listTaskActivity, listTaskComments, updateSubtask, updateTaskComment } from "../controllers/task-collaboration-controller.js";
import { createSubtaskSchema, moveTaskSchema, taskCommentParamSchema, taskCommentSchema, taskIdParamSchema, taskSubtaskParamSchema, updateSubtaskSchema, updateTaskSchema } from "../libs/validate-schema.js";
import authenticate from "../middleware/auth.js";
import { loadTaskWorkspace, requireTaskDeletePermission } from "../middleware/task-auth.js";
import { requireWorkspaceContentManager, requireWorkspaceMember } from "../middleware/workspace-auth.js";

const router = express.Router();

router.get("/:taskId", authenticate, validateRequest({ params: taskIdParamSchema }), loadTaskWorkspace, requireWorkspaceMember, getTask);
router.patch("/:taskId", authenticate, validateRequest({ params: taskIdParamSchema, body: updateTaskSchema }), loadTaskWorkspace, requireWorkspaceContentManager, updateTask);
router.patch("/:taskId/move", authenticate, validateRequest({ params: taskIdParamSchema, body: moveTaskSchema }), loadTaskWorkspace, requireWorkspaceContentManager, moveTask);
router.delete("/:taskId", authenticate, validateRequest({ params: taskIdParamSchema }), loadTaskWorkspace, requireWorkspaceMember, requireTaskDeletePermission, deleteTask);
router.post("/:taskId/subtasks", authenticate, validateRequest({ params: taskIdParamSchema, body: createSubtaskSchema }), loadTaskWorkspace, requireWorkspaceContentManager, addSubtask);
router.patch("/:taskId/subtasks/:subtaskId", authenticate, validateRequest({ params: taskSubtaskParamSchema, body: updateSubtaskSchema }), loadTaskWorkspace, requireWorkspaceContentManager, updateSubtask);
router.delete("/:taskId/subtasks/:subtaskId", authenticate, validateRequest({ params: taskSubtaskParamSchema }), loadTaskWorkspace, requireWorkspaceContentManager, deleteSubtask);
router.get("/:taskId/comments", authenticate, validateRequest({ params: taskIdParamSchema }), loadTaskWorkspace, requireWorkspaceMember, listTaskComments);
router.post("/:taskId/comments", authenticate, validateRequest({ params: taskIdParamSchema, body: taskCommentSchema }), loadTaskWorkspace, requireWorkspaceContentManager, createTaskComment);
router.patch("/:taskId/comments/:commentId", authenticate, validateRequest({ params: taskCommentParamSchema, body: taskCommentSchema }), loadTaskWorkspace, requireWorkspaceContentManager, updateTaskComment);
router.delete("/:taskId/comments/:commentId", authenticate, validateRequest({ params: taskCommentParamSchema }), loadTaskWorkspace, requireWorkspaceContentManager, deleteTaskComment);
router.get("/:taskId/activity", authenticate, validateRequest({ params: taskIdParamSchema }), loadTaskWorkspace, requireWorkspaceMember, listTaskActivity);

export default router;
