import express from "express";
import { validateRequest } from "zod-express-middleware";
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../libs/validate-schema.js";
import {
  resendVerification,
  registerUser,
  loginUser,
  verifyEmail,
  forgotPassword,
  resetPassword,
} from "../controllers/auth-controller.js";

const router = express.Router();

router.post(
  "/register",
  validateRequest({ body: registerSchema }),
  resendVerification,
  registerUser,
);

router.post(
  "/login",
  validateRequest({ body: loginSchema }),
  loginUser,
);

router.post(
  "/verify-email",
  validateRequest({ body: verifyEmailSchema }),
  verifyEmail,
);

router.post(
  "/forgot-password",
  validateRequest({ body: forgotPasswordSchema }),
  forgotPassword,
);

router.post(
  "/reset-password",
  validateRequest({ body: resetPasswordSchema }),
  resetPassword,
);

router.post("/resend-verification", validateRequest({ body: forgotPasswordSchema }), resendVerification);

export default router;
