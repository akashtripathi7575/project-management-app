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
  createWorkspaceInvitation,
  listWorkspaceInvitations,
  removeWorkspaceMember,
  revokeWorkspaceInvitation,
  updateWorkspaceMemberRole,
} from "../controllers/workspace-collaboration-controller.js";
import { createProject, listProjects } from "../controllers/project-controller.js";
import { listMyTasks } from "../controllers/task-controller.js";
import {
  createWorkspaceInvitationSchema,
  createWorkspaceSchema,
  invitationIdParamSchema,
  updateWorkspaceSchema,
  updateWorkspaceMemberRoleSchema,
  workspaceIdParamSchema,
  workspaceMemberIdParamSchema,
  createProjectSchema,
  projectListQuerySchema,
  taskListQuerySchema,
} from "../libs/validate-schema.js";
import authenticate from "../middleware/auth.js";
import {
  loadWorkspace,
  requireWorkspaceAdmin,
  requireWorkspaceContentManager,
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

router.post(
  "/:workspaceId/projects",
  authenticate,
  validateRequest({ params: workspaceIdParamSchema, body: createProjectSchema }),
  loadWorkspace,
  requireWorkspaceContentManager,
  createProject,
);

router.get(
  "/:workspaceId/projects",
  authenticate,
  validateRequest({ params: workspaceIdParamSchema, query: projectListQuerySchema }),
  loadWorkspace,
  requireWorkspaceMember,
  listProjects,
);

router.get(
  "/:workspaceId/my-tasks",
  authenticate,
  validateRequest({ params: workspaceIdParamSchema, query: taskListQuerySchema }),
  loadWorkspace,
  requireWorkspaceMember,
  listMyTasks,
);

router.get(
  "/:workspaceId/members",
  authenticate,
  validateRequest({ params: workspaceIdParamSchema }),
  loadWorkspace,
  requireWorkspaceMember,
  getWorkspaceMembers,
);

router.patch(
  "/:workspaceId/members/:memberId/role",
  authenticate,
  validateRequest({
    params: workspaceMemberIdParamSchema,
    body: updateWorkspaceMemberRoleSchema,
  }),
  loadWorkspace,
  requireWorkspaceAdmin,
  updateWorkspaceMemberRole,
);

router.delete(
  "/:workspaceId/members/:memberId",
  authenticate,
  validateRequest({ params: workspaceMemberIdParamSchema }),
  loadWorkspace,
  requireWorkspaceAdmin,
  removeWorkspaceMember,
);

router.post(
  "/:workspaceId/invitations",
  authenticate,
  validateRequest({
    params: workspaceIdParamSchema,
    body: createWorkspaceInvitationSchema,
  }),
  loadWorkspace,
  requireWorkspaceAdmin,
  createWorkspaceInvitation,
);

router.get(
  "/:workspaceId/invitations",
  authenticate,
  validateRequest({ params: workspaceIdParamSchema }),
  loadWorkspace,
  requireWorkspaceAdmin,
  listWorkspaceInvitations,
);

router.delete(
  "/:workspaceId/invitations/:invitationId",
  authenticate,
  validateRequest({ params: invitationIdParamSchema }),
  loadWorkspace,
  requireWorkspaceAdmin,
  revokeWorkspaceInvitation,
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
