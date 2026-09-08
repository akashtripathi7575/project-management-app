import { requiresEmailVerification } from "../libs/production-config.js";
import crypto from "crypto";
import User from "../models/user.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { sendVerificationEmail, sendResetPasswordEmail } from "../libs/send-email.js";
import aj from "../libs/abuse-protection.js";

// ─── Register ────────────────────────────────────────────────────────
const registerUser = async (req, res) => {
  try {
    const { name, password } = req.body;
    const email = req.body.email.trim().toLowerCase();

    const decision = await aj.protect(req, { email, requested: 1 });
    console.log("Abuse protection decision:", decision.conclusion);

    if (decision.isDenied()) {
      if (decision.reason.isRateLimit()) {
        return res.status(429).json({ message: "Too many requests. Please try again later." });
      }
      if (decision.reason.isEmail()) {
        return res.status(400).json({ message: "Invalid email address." });
      }
      if (decision.reason.isBot()) {
        return res.status(403).json({ message: "Bot activity detected." });
      }
      return res.status(403).json({ message: "Request denied." });
    }

    if (decision.isErrored()) {
      console.error("Abuse protection unavailable.");
      if (process.env.NODE_ENV === "production") {
        return res.status(500).json({ message: "Service unavailable. Please try again later." });
      }
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "Email address already in use." });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Generate a secure verification token
    const verificationToken = crypto.randomBytes(32).toString("hex");
    const verificationTokenExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await User.create({
      name,
      email,
      password: hashedPassword,
      verificationToken: crypto.createHash("sha256").update(verificationToken).digest("hex"),
      verificationTokenExpires,
    });

    // Attempt delivery; a provider failure does not discard the created account.
    await sendVerificationEmail(email, verificationToken);

    res.status(201).json({
      message: "Account created successfully. Please check your email to verify your account.",
    });
  } catch (error) {
    console.error("Register error:", error.name);
    res.status(500).json({ message: "Internal server error." });
  }
};

// ─── Verify Email ────────────────────────────────────────────────────
const verifyEmail = async (req, res) => {
  try {
    const { token } = req.body;

    const user = await User.findOneAndUpdate({
      verificationToken: crypto.createHash("sha256").update(token).digest("hex"),
      verificationTokenExpires: { $gt: new Date() },
    }, { $set: { isEmailVerified: true }, $unset: { verificationToken: 1, verificationTokenExpires: 1 } });
    if (!user) return res.status(400).json({ message: "Invalid or expired verification token. Request a new verification email." });

    res.status(200).json({ message: "Email verified successfully. You can now sign in." });
  } catch (error) {
    console.error("Verify email error:", error.name);
    res.status(500).json({ message: "Internal server error." });
  }
};

// ─── Login ───────────────────────────────────────────────────────────
const loginUser = async (req, res) => {
  try {
    const { password } = req.body;
    const email = req.body.email.trim().toLowerCase();

    const decision = await aj.protect(req, { email, requested: 1 });
    console.log("Abuse protection decision:", decision.conclusion);

    if (decision.isDenied()) {
      if (decision.reason.isRateLimit()) {
        return res.status(429).json({ message: "Too many requests. Please try again later." });
      }
      return res.status(403).json({ message: "Request denied." });
    }

    if (decision.isErrored()) {
      console.error("Abuse protection unavailable.");
      if (process.env.NODE_ENV === "production") {
        return res.status(500).json({ message: "Service unavailable." });
      }
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    if (requiresEmailVerification() && !user.isEmailVerified) {
      return res.status(403).json({ message: "Please verify your email before signing in. You can request a new verification email below." });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    const token = jwt.sign(
      { userId: user._id, tokenVersion: user.tokenVersion ?? 0 },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );

    res.status(200).json({
      message: "Login successful.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error.name);
    res.status(500).json({ message: "Internal server error." });
  }
};

// ─── Forgot Password ────────────────────────────────────────────────
const forgotPassword = async (req, res) => {
  try {
    const email = req.body.email.trim().toLowerCase();

    const decision = await aj.protect(req, { email, requested: 1 });
    console.log("Abuse protection decision:", decision.conclusion);

    if (decision.isDenied()) {
      if (decision.reason.isRateLimit()) {
        return res.status(429).json({ message: "Too many requests. Please try again later." });
      }
      return res.status(403).json({ message: "Request denied." });
    }

    if (decision.isErrored() && process.env.NODE_ENV === "production") return res.status(503).json({ message: "Service unavailable." });

    // Always return generic response to prevent user enumeration
    const genericMessage = "If an account with that email exists, a password reset link has been sent.";

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(200).json({ message: genericMessage });
    }

    // Generate secure reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    const hashedResetToken = crypto.createHash("sha256").update(resetToken).digest("hex");

    user.resetPasswordToken = hashedResetToken;
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    await user.save();

    // Send the unhashed token in the email; store the hashed version in DB
    await sendResetPasswordEmail(email, resetToken);

    res.status(200).json({ message: genericMessage });
  } catch (error) {
    console.error("Forgot password error:", error.name);
    res.status(500).json({ message: "Internal server error." });
  }
};

// ─── Reset Password ─────────────────────────────────────────────────
const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    // Hash the incoming token to compare with stored hashed token
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const eligible = await User.findOne({ resetPasswordToken: hashedToken, resetPasswordExpires: { $gt: new Date() } });
    if (!eligible) return res.status(400).json({ message: "Invalid or expired reset token." });
    const password = await bcrypt.hash(newPassword, 10);
    const user = await User.findOneAndUpdate({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }, { $set: { password }, $inc: { tokenVersion: 1 }, $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 } });
    if (!user) return res.status(400).json({ message: "Invalid or expired reset token." });

    res.status(200).json({ message: "Password reset successfully. You can now sign in." });
  } catch (error) {
    console.error("Reset password error:", error.name);
    res.status(500).json({ message: "Internal server error." });
  }
};

const resendVerification = async (req, res) => {
  try {
    const email = req.body.email.trim().toLowerCase();
    const decision = await aj.protect(req, { email, requested: 1 });
    if (decision.isDenied()) return res.status(429).json({ message: "Please try again later." });
    if (decision.isErrored() && process.env.NODE_ENV === "production") return res.status(503).json({ message: "Service unavailable." });
    const token = crypto.randomBytes(32).toString("hex");
    const user = await User.findOneAndUpdate({ email, isEmailVerified: false }, { $set: {
      verificationToken: crypto.createHash("sha256").update(token).digest("hex"),
      verificationTokenExpires: new Date(Date.now() + 60 * 60 * 1000),
    } });
    if (user) await sendVerificationEmail(email, token);
    res.json({ message: "If your account needs verification, a new link has been sent." });
  } catch (error) {
    console.error("Verification resend failed:", error.name);
    res.status(500).json({ message: "Could not process request." });
  }
};

export { resendVerification, registerUser, loginUser, verifyEmail, forgotPassword, resetPassword };
