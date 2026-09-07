import User from "../models/user.js";
import WorkspaceInvitation from "../models/workspace-invitation.js";

// Expiry is enforced on use. Cleanup removes expired hashes without deleting users.
export async function cleanupExpiredTokens(now = new Date()) {
  const verification = await User.updateMany({ verificationTokenExpires: { $lte: now } }, { $unset: { verificationToken: 1, verificationTokenExpires: 1 } });
  const reset = await User.updateMany({ resetPasswordExpires: { $lte: now } }, { $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 } });
  const invitations = await WorkspaceInvitation.updateMany({ status: "pending", expiresAt: { $lte: now } }, { $set: { status: "expired" }, $inc: { __v: 1 } });
  return { verificationTokensCleared: verification.modifiedCount, resetTokensCleared: reset.modifiedCount, invitationsExpired: invitations.modifiedCount };
}
