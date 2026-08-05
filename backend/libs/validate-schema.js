import { z } from "zod";

const workspaceColorSchema = z
  .string()
  .trim()
  .regex(
    /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/,
    "Workspace color must be a valid hex color",
  );

const projectStatusSchema = z.enum(["active", "on-hold", "completed", "archived"]);
const projectDeadlineSchema = z
  .string()
  .datetime({ offset: true, message: "Deadline must be a valid ISO date" });
const projectFieldsSchema = {
  name: z.string().trim().min(2, "Project name must be at least 2 characters").max(100, "Project name must be at most 100 characters"),
  description: z.string().trim().max(1000, "Project description must be at most 1000 characters").optional(),
  status: projectStatusSchema.optional(),
  deadline: projectDeadlineSchema.nullable().optional(),
  color: workspaceColorSchema.optional(),
};

const createProjectSchema = z.object(projectFieldsSchema).strict();
const updateProjectSchema = z
  .object({ ...projectFieldsSchema, name: projectFieldsSchema.name.optional() })
  .strict()
  .refine((data) => Object.keys(data).length > 0, { message: "At least one project field is required" });

const projectIdParamSchema = z.object({
  projectId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid project ID"),
});

const projectListQuerySchema = z.object({
  status: projectStatusSchema.optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(["created", "deadline"]).optional(),
  order: z.enum(["asc", "desc"]).optional(),
});

const objectIdSchema = (label) => z.string().regex(/^[0-9a-fA-F]{24}$/, `Invalid ${label} ID`);
const taskStatusSchema = z.enum(["todo", "in-progress", "review", "done"]);
const taskPrioritySchema = z.enum(["low", "medium", "high", "critical"]);
const taskDueDateSchema = z.string().datetime({ offset: true, message: "Due date must be a valid ISO date" });
const taskFieldsSchema = {
  title: z.string().trim().min(2, "Task title must be at least 2 characters").max(150, "Task title must be at most 150 characters"),
  description: z.string().trim().max(3000, "Task description must be at most 3000 characters").optional(),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  assignees: z.array(objectIdSchema("assignee")).max(25, "A task may have at most 25 assignees").optional(),
  dueDate: taskDueDateSchema.nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(30)).max(10, "A task may have at most 10 labels").optional(),
  order: z.number().finite().min(0).optional(),
};
const createTaskSchema = z.object(taskFieldsSchema).strict();
const updateTaskSchema = z.object({ ...taskFieldsSchema, title: taskFieldsSchema.title.optional() }).strict()
  .refine((data) => Object.keys(data).length > 0, { message: "At least one task field is required" });
const moveTaskSchema = z.object({
  status: taskStatusSchema,
  version: z.number().int().min(0),
  previousTaskId: objectIdSchema("previous task").nullable().optional(),
  nextTaskId: objectIdSchema("next task").nullable().optional(),
  order: z.number().finite().min(0).optional(),
}).strict().refine(
  (data) => data.order !== undefined || data.previousTaskId !== undefined || data.nextTaskId !== undefined,
  { message: "A task position is required" },
);
const taskIdParamSchema = z.object({ taskId: objectIdSchema("task") });
const taskSubtaskParamSchema = taskIdParamSchema.extend({ subtaskId: objectIdSchema("subtask") });
const taskCommentParamSchema = taskIdParamSchema.extend({ commentId: objectIdSchema("comment") });
const createSubtaskSchema = z.object({ title: z.string().trim().min(2).max(150) }).strict();
const updateSubtaskSchema = z.object({ title: z.string().trim().min(2).max(150).optional(), completed: z.boolean().optional() }).strict()
  .refine((data) => Object.keys(data).length > 0, { message: "At least one subtask field is required" });
const taskCommentSchema = z.object({ body: z.string().trim().min(1, "Comment cannot be empty").max(2000, "Comment must be at most 2000 characters") }).strict();
const notificationTypeSchema = z.enum([
  "task-assigned",
  "task-status-changed",
  "comment-added",
  "workspace-invitation",
  "invitation-accepted",
  "member-role-changed",
  "member-removed",
  "task-due-soon",
]);
const notificationIdParamSchema = z.object({
  notificationId: objectIdSchema("notification"),
});
const notificationListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  unreadOnly: z.enum(["true", "false"]).optional(),
  type: notificationTypeSchema.optional(),
});
const taskListQuerySchema = z.object({
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  assignee: objectIdSchema("assignee").optional(),
  dueFrom: taskDueDateSchema.optional(),
  dueTo: taskDueDateSchema.optional(),
  search: z.string().trim().max(150).optional(),
  sort: z.enum(["order", "dueDate", "createdAt", "priority"]).optional(),
  order: z.enum(["asc", "desc"]).optional(),
  includeCompleted: z.enum(["true", "false"]).optional(),
}).refine((data) => !data.dueFrom || !data.dueTo || new Date(data.dueFrom) <= new Date(data.dueTo), {
  message: "Due date start must be before the end date",
});

const registerSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(50, "Name must be at most 50 characters"),
  email: z
    .string()
    .email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(64, "Password must be at most 64 characters"),
});

const loginSchema = z.object({
  email: z
    .string()
    .email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(64, "Password must be at most 64 characters"),
});

const verifyEmailSchema = z.object({
  token: z.string().min(1, "Verification token is required"),
});

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .email("Invalid email address"),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(64, "Password must be at most 64 characters"),
});

const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters")
    .max(80, "Workspace name must be at most 80 characters"),
  description: z
    .string()
    .trim()
    .max(500, "Workspace description must be at most 500 characters")
    .optional(),
  color: workspaceColorSchema.optional(),
});

const updateWorkspaceSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Workspace name must be at least 2 characters")
      .max(80, "Workspace name must be at most 80 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .max(500, "Workspace description must be at most 500 characters")
      .optional(),
    color: workspaceColorSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one workspace field is required",
  });

const workspaceIdParamSchema = z.object({
  workspaceId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid workspace ID"),
});

const workspaceInvitationRoleSchema = z.enum(["admin", "member", "viewer"]);

const createWorkspaceInvitationSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  role: workspaceInvitationRoleSchema,
});

const invitationIdParamSchema = workspaceIdParamSchema.extend({
  invitationId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid invitation ID"),
});

const invitationTokenParamSchema = z.object({
  token: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "Invalid invitation token"),
});

const workspaceMemberIdParamSchema = workspaceIdParamSchema.extend({
  memberId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid member ID"),
});

const updateWorkspaceMemberRoleSchema = z.object({
  role: workspaceInvitationRoleSchema,
});

export {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  createWorkspaceSchema,
  updateWorkspaceSchema,
  workspaceIdParamSchema,
  createWorkspaceInvitationSchema,
  invitationIdParamSchema,
  invitationTokenParamSchema,
  updateWorkspaceMemberRoleSchema,
  workspaceMemberIdParamSchema,
  createProjectSchema,
  updateProjectSchema,
  projectIdParamSchema,
  projectListQuerySchema,
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
  taskIdParamSchema,
  taskListQuerySchema,
  taskSubtaskParamSchema,
  taskCommentParamSchema,
  createSubtaskSchema,
  updateSubtaskSchema,
  taskCommentSchema,
  notificationIdParamSchema,
  notificationListQuerySchema,
};
