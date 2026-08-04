import {z} from "zod";

export const SignInSchema = z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
});

export const SignUpSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Invalid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Please confirm your password"),
}).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
});

export const ForgotPasswordSchema = z.object({
    email: z.string().email("Invalid email address"),
});

export const ResetPasswordSchema = z.object({
    newPassword: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Please confirm your password"),
}).refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
});

export const WorkspaceFormSchema = z.object({
    name: z.string().trim()
        .min(2, "Workspace name must be at least 2 characters")
        .max(80, "Workspace name must be at most 80 characters"),
    description: z.string().trim()
        .max(500, "Description must be at most 500 characters"),
    color: z.string().trim()
        .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Enter a valid hex color"),
});

export const InviteMemberSchema = z.object({
    email: z.string().trim().toLowerCase().email("Enter a valid email address"),
    role: z.enum(["admin", "member", "viewer"]),
});

export const ProjectFormSchema = z.object({
    name: z.string().trim().min(2, "Project name must be at least 2 characters").max(100, "Project name must be at most 100 characters"),
    description: z.string().trim().max(1000, "Description must be at most 1000 characters"),
    status: z.enum(["active", "on-hold", "completed", "archived"]),
    deadline: z.string(),
    color: z.string().trim().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Enter a valid hex color"),
});

export const TaskFormSchema = z.object({
    title: z.string().trim().min(2, "Task title must be at least 2 characters").max(150, "Task title must be at most 150 characters"),
    description: z.string().trim().max(3000, "Description must be at most 3000 characters"),
    status: z.enum(["todo", "in-progress", "review", "done"]),
    priority: z.enum(["low", "medium", "high", "critical"]),
    assignees: z.array(z.string()),
    dueDate: z.string(),
    labels: z.string().max(320, "Use at most 10 short labels"),
});
