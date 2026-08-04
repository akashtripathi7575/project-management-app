import express from "express";
import { validateRequest } from "zod-express-middleware";
import {
  deleteProject,
  getProject,
  updateProject,
} from "../controllers/project-controller.js";
import { createTask, listProjectTasks } from "../controllers/task-controller.js";
import { createTaskSchema, projectIdParamSchema, taskListQuerySchema, updateProjectSchema } from "../libs/validate-schema.js";
import authenticate from "../middleware/auth.js";
import { loadProjectWorkspace } from "../middleware/project-auth.js";
import {
  requireWorkspaceAdmin,
  requireWorkspaceContentManager,
  requireWorkspaceMember,
} from "../middleware/workspace-auth.js";

const router = express.Router();

router.post("/:projectId/tasks", authenticate, validateRequest({ params: projectIdParamSchema, body: createTaskSchema }), loadProjectWorkspace, requireWorkspaceContentManager, createTask);
router.get("/:projectId/tasks", authenticate, validateRequest({ params: projectIdParamSchema, query: taskListQuerySchema }), loadProjectWorkspace, requireWorkspaceMember, listProjectTasks);

router.get(
  "/:projectId",
  authenticate,
  validateRequest({ params: projectIdParamSchema }),
  loadProjectWorkspace,
  requireWorkspaceMember,
  getProject,
);

router.patch(
  "/:projectId",
  authenticate,
  validateRequest({ params: projectIdParamSchema, body: updateProjectSchema }),
  loadProjectWorkspace,
  requireWorkspaceContentManager,
  updateProject,
);

router.delete(
  "/:projectId",
  authenticate,
  validateRequest({ params: projectIdParamSchema }),
  loadProjectWorkspace,
  requireWorkspaceAdmin,
  deleteProject,
);

export default router;
