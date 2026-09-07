import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true,
    },
    password: {
        type: String,
        required: true,
        select: false,
    },
    name: {
        type: String,
        required: true,
        trim: true,
    },
    profilePicture: {
        type: String,
        trim: true,
    },
    isEmailVerified: {
        type: Boolean,
        default: false,
    },
    verificationToken: {
        type: String,
        select: false,
    },
    verificationTokenExpires: {
        type: Date,
        select: false,
    },
    resetPasswordToken: {
        type: String,
        select: false,
    },
    resetPasswordExpires: {
        type: Date,
        select: false,
    },
    tokenVersion: { type: Number, default: 0 },
    lastLogin: {
        type: Date,
    },
    is2FAEnabled: {
        type: Boolean,
        default: false,
    },
    twoFAOtp: {
        type: String,
        select: false,
    },
    twoFAOtpExpires: {
        type: Date,
        select: false,
    },
}, {
    timestamps: true,
});

userSchema.index({ verificationTokenExpires: 1 }, { sparse: true });
userSchema.index({ resetPasswordExpires: 1 }, { sparse: true });
const User = mongoose.model("User", userSchema);

export default User;
