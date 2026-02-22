import { Resend } from "resend";
import dotenv from "dotenv";

dotenv.config();

const resend = new Resend(process.env.RESEND_API);

export const sendVerificationEmail = async (email, verificationToken) => {
  try {
    const verifyUrl = `${process.env.FRONTEND_URL}/verify-email?token=${verificationToken}`;

    const { data, error } = await resend.emails.send({
      from: "FlowDesk <onboarding@resend.dev>",
      to: email,
      subject: "Verify your email address for FlowDesk",
      html: `
        <h2>Verify Your Email</h2>
        <p>Click the link below to verify your email address:</p>
        <a href="${verifyUrl}">${verifyUrl}</a>
      `,
    });

    if (error) {
      console.error("Resend error:", error);
      return false;
    }

    console.log("Email sent:", data);
    return true;

  } catch (error) {
    console.error("Email error:", error);
    return false;
  }
};