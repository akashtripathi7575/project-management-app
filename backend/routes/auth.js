import express from "express";
import protection from "../libs/abuse-protection.js";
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
const protectTokenRequest = async (req, res, next) => {
  const decision = await protection.protect(req);
  if (decision.isDenied()) return res.status(429).json({ message: "Too many requests. Please try again later." });
  if (decision.isErrored()) return res.status(503).json({ message: "Service unavailable." });
  next();
};

router.post(
  "/register",
  validateRequest({ body: registerSchema }),
  registerUser,
);

router.post(
  "/login",
  validateRequest({ body: loginSchema }),
  loginUser,
);

router.post(
  "/verify-email",
  protectTokenRequest,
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
  protectTokenRequest,
  validateRequest({ body: resetPasswordSchema }),
  resetPassword,
);

router.post("/resend-verification", validateRequest({ body: forgotPasswordSchema }), resendVerification);

export default router;
