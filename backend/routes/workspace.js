import express from "express";
import { validateRequest } from "zod-express-middleware";
import {
  createWorkspace,
  deleteWorkspace,
  getWorkspace,
  getWorkspaceMembers,
  getWorkspaces,
  updateWorkspace,
} from "../controllers/workspace-controller.js";
import {
  createWorkspaceSchema,
  updateWorkspaceSchema,
  workspaceIdParamSchema,
} from "../libs/validate-schema.js";
import authenticate from "../middleware/auth.js";
import {
  loadWorkspace,
  requireWorkspaceAdmin,
  requireWorkspaceMember,
  requireWorkspaceOwner,
} from "../middleware/workspace-auth.js";

const router = express.Router();

router.post(
  "/",
  authenticate,
  validateRequest({ body: createWorkspaceSchema }),
  createWorkspace,
);

router.get("/", authenticate, getWorkspaces);

router.get(
  "/:workspaceId/members",
  authenticate,
  validateRequest({ params: workspaceIdParamSchema }),
  loadWorkspace,
  requireWorkspaceMember,
  getWorkspaceMembers,
);

router.get(
  "/:workspaceId",
  authenticate,
  validateRequest({ params: workspaceIdParamSchema }),
  loadWorkspace,
  requireWorkspaceMember,
  getWorkspace,
);

router.put(
  "/:workspaceId",
  authenticate,
  validateRequest({ params: workspaceIdParamSchema, body: updateWorkspaceSchema }),
  loadWorkspace,
  requireWorkspaceAdmin,
  updateWorkspace,
);

router.delete(
  "/:workspaceId",
  authenticate,
  validateRequest({ params: workspaceIdParamSchema }),
  loadWorkspace,
  requireWorkspaceOwner,
  deleteWorkspace,
);

export default router;
