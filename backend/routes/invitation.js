import express from "express";
import { validateRequest } from "zod-express-middleware";
import {
  acceptWorkspaceInvitation,
  previewWorkspaceInvitation,
} from "../controllers/workspace-collaboration-controller.js";
import { invitationTokenParamSchema } from "../libs/validate-schema.js";
import authenticate from "../middleware/auth.js";

const router = express.Router();

router.get(
  "/:token",
  validateRequest({ params: invitationTokenParamSchema }),
  previewWorkspaceInvitation,
);

router.post(
  "/:token/accept",
  authenticate,
  validateRequest({ params: invitationTokenParamSchema }),
  acceptWorkspaceInvitation,
);

export default router;
