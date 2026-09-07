import { z } from "zod";

export const passwordSchema = z.string().min(8).max(64)
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must be at most 72 UTF-8 bytes");
export const profileSchema = z.object({
  name: z.string().trim().min(2).max(50).optional(),
  profilePicture: z.string().url().max(2000).refine((value) => {
    try { return new URL(value).protocol === "https:"; } catch { return false; }
  }, "Use an HTTPS image URL").optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "At least one profile field is required");
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(256),
  newPassword: passwordSchema,
}).strict().refine((value) => value.currentPassword !== value.newPassword, "Choose a different password");
