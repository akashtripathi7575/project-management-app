import express from "express";
import authenticate from "../middleware/auth.js";
import { getProfile, updateProfile, changePassword } from "../controllers/user-controller.js";

import { profileSchema, changePasswordSchema } from "../libs/account-schema.js";
import { validateRequest } from "zod-express-middleware";

const router = express.Router();

router.get("/profile", authenticate, getProfile);
router.put("/profile", authenticate, validateRequest({ body: profileSchema }), updateProfile);

router.post("/change-password", authenticate, validateRequest({ body: changePasswordSchema }), changePassword);

router.post("/logout", authenticate, async (req, res, next) => {
  try {
    await req.user.updateOne({ $inc: { tokenVersion: 1 } });
    res.json({ message: "Signed out on all devices." });
  } catch (error) { next(error); }
});

export default router;
