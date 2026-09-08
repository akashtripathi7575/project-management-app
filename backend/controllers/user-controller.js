import bcrypt from "bcrypt";
import { profileSchema, changePasswordSchema } from "../libs/account-schema.js";
import aj from "../libs/abuse-protection.js";
import User from "../models/user.js";

// ─── Get Profile ─────────────────────────────────────────────────────
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    res.status(200).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        profilePicture: user.profilePicture,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Get profile error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

// ─── Update Profile ──────────────────────────────────────────────────
const updateProfile = async (req, res) => {
  try {
    const { name, profilePicture } = profileSchema.parse(req.body);

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    if (name !== undefined) user.name = name;
    if (profilePicture !== undefined) user.profilePicture = profilePicture;

    await user.save();

    res.status(200).json({
      message: "Profile updated successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        profilePicture: user.profilePicture,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Update profile error:", { name: error?.name, code: error?.code });
    res.status(500).json({ message: "Internal server error." });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const decision = await aj.protect(req, { email: req.user.email, requested: 1 });
    if (decision.isDenied()) return res.status(429).json({ message: "Too many requests. Please try again later." });
    if (decision.isErrored() && process.env.NODE_ENV === "production") return res.status(503).json({ message: "Service unavailable." });
    const user = await User.findById(req.user._id).select("+password");
    if (!user) return res.status(404).json({ message: "User not found." });
    if (!await bcrypt.compare(currentPassword, user.password)) return res.status(400).json({ message: "Current password is incorrect." });
    const password = await bcrypt.hash(newPassword, 10);
    const result = await User.updateOne({ _id: user._id, password: user.password }, {
      $set: { password }, $inc: { tokenVersion: 1 },
      $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 },
    });
    if (!result.modifiedCount) return res.status(409).json({ message: "Account changed. Please sign in and try again." });
    res.json({ message: "Password changed. Please sign in again on all devices." });
  } catch (error) {
    console.error("Change password failed:", error.name);
    res.status(500).json({ message: "Could not change password." });
  }
};

export { getProfile, updateProfile, changePassword };
