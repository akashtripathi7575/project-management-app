import express from "express";
import { validateRequest } from "zod-express-middleware";
import {
  deleteNotification,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../controllers/notification-controller.js";
import {
  notificationIdParamSchema,
  notificationListQuerySchema,
} from "../libs/validate-schema.js";
import authenticate from "../middleware/auth.js";

const router = express.Router();

router.get(
  "/",
  authenticate,
  validateRequest({ query: notificationListQuerySchema }),
  listNotifications,
);
router.get("/unread-count", authenticate, getUnreadNotificationCount);
router.patch("/read-all", authenticate, markAllNotificationsRead);
router.patch(
  "/:notificationId/read",
  authenticate,
  validateRequest({ params: notificationIdParamSchema }),
  markNotificationRead,
);
router.delete(
  "/:notificationId",
  authenticate,
  validateRequest({ params: notificationIdParamSchema }),
  deleteNotification,
);

export default router;
