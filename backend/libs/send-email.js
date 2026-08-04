import { Resend } from "resend";

const getResendClient = () => {
  if (!process.env.RESEND_API) {
    throw new Error("RESEND_API is not configured.");
  }

  return new Resend(process.env.RESEND_API);
};

export const sendVerificationEmail = async (email, verificationToken) => {
  try {
    const resend = getResendClient();
    const verifyUrl = `${process.env.FRONTEND_URL}/verify-email?token=${verificationToken}`;

    const { data, error } = await resend.emails.send({
      from: "FlowDesk <onboarding@resend.dev>",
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
      console.error("Resend error:", error);
      return false;
    }

    console.log("Verification email sent:", data);
    return true;

  } catch (error) {
    console.error("Email error:", error);
    return false;
  }
};

export const sendResetPasswordEmail = async (email, resetToken) => {
  try {
    const resend = getResendClient();
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

    const { data, error } = await resend.emails.send({
      from: "FlowDesk <onboarding@resend.dev>",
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
      console.error("Resend error:", error);
      return false;
    }

    console.log("Reset password email sent:", data);
    return true;

  } catch (error) {
    console.error("Email error:", error);
    return false;
  }
};
