import { Resend } from "resend";

const getResendClient = () => {
  if (!process.env.RESEND_API) {
    throw new Error("RESEND_API is not configured.");
  }

  return new Resend(process.env.RESEND_API);
};

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

export const sendVerificationEmail = async (email, verificationToken) => {
  try {
    const resend = getResendClient();
    const verifyUrl = `${process.env.FRONTEND_URL}/verify-email?token=${verificationToken}`;

    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || (process.env.NODE_ENV !== "production" ? "FlowDesk <onboarding@resend.dev>" : undefined),
      to: email,
      subject: "Verify your email address for FlowDesk",
      html: `
        <h2>Verify Your Email</h2>
        <p>Click the link below to verify your email address:</p>
        <a href="${verifyUrl}">${verifyUrl}</a>
        <p>This link expires in 1 hour.</p>
      `,
    });

    if (error) {
      console.error("Email delivery failed:", error.name);
      return false;
    }

    console.log("Verification email sent.");
    return true;

  } catch (error) {
    console.error("Email delivery failed:", error.name);
    return false;
  }
};

export const sendResetPasswordEmail = async (email, resetToken) => {
  try {
    const resend = getResendClient();
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || (process.env.NODE_ENV !== "production" ? "FlowDesk <onboarding@resend.dev>" : undefined),
      to: email,
      subject: "Reset your password for FlowDesk",
      html: `
        <h2>Reset Your Password</h2>
        <p>You requested a password reset. Click the link below to set a new password:</p>
        <a href="${resetUrl}">${resetUrl}</a>
        <p>This link expires in 15 minutes.</p>
        <p>If you didn't request this, please ignore this email.</p>
      `,
    });

    if (error) {
      console.error("Email delivery failed:", error.name);
      return false;
    }

    console.log("Reset password email sent.");
    return true;

  } catch (error) {
    console.error("Email delivery failed:", error.name);
    return false;
  }
};

export const sendWorkspaceInvitationEmail = async ({
  email,
  invitationUrl,
  inviterName,
  role,
  workspaceName,
  expiresAt,
}) => {
  try {
    const resend = getResendClient();
    const safeWorkspaceName = escapeHtml(workspaceName);
    const safeInviterName = escapeHtml(inviterName);
    const safeRole = escapeHtml(role);
    const safeInvitationUrl = escapeHtml(invitationUrl);
    const expiration = new Intl.DateTimeFormat("en", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(expiresAt);

    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || (process.env.NODE_ENV !== "production" ? "FlowDesk <onboarding@resend.dev>" : undefined),
      to: email,
      subject: `You're invited to ${workspaceName} on FlowDesk`,
      html: `
        <h2>Join ${safeWorkspaceName} on FlowDesk</h2>
        <p>${safeInviterName} invited you to join as a <strong>${safeRole}</strong>.</p>
        <p><a href="${safeInvitationUrl}">Accept workspace invitation</a></p>
        <p>This invitation expires on ${escapeHtml(expiration)} UTC.</p>
        <p>If you weren't expecting this invitation, you can ignore this email.</p>
      `,
    });

    if (error) {
      console.error("Invitation delivery failed:", error.name);
      return false;
    }

    console.log("Workspace invitation email sent.");
    return true;
  } catch (error) {
    console.error("Invitation delivery failed:", error.name);
    return false;
  }
};
