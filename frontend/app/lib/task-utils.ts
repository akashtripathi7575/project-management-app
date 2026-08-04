import type { TaskPriority, TaskStatus, WorkspaceRole } from "@/types";

export const TASK_STATUSES: TaskStatus[] = ["todo", "in-progress", "review", "done"];
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = { todo: "To do", "in-progress": "In progress", review: "Review", done: "Done" };
export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = { low: "Low", medium: "Medium", high: "High", critical: "Critical" };
export const canManageTasks = (role: WorkspaceRole | null) => role === "owner" || role === "admin" || role === "member";
export const formatTaskDate = (value: string | null) => !value ? "No due date" : new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(new Date(value));
export const taskDueDateIso = (value: string) => value ? new Date(`${value}T12:00:00.000Z`).toISOString() : null;
export const taskDueDateInput = (value: string | null) => value?.slice(0, 10) ?? "";
