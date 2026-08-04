import type { Project, ProjectStatus, WorkspaceRole } from "@/types";

export const getProjectWorkspaceId = (workspace: Project["workspace"]) =>
  typeof workspace === "string" ? workspace : workspace._id;

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  active: "Active",
  "on-hold": "On hold",
  completed: "Completed",
  archived: "Archived",
};

export const canCreateOrEditProjects = (role: WorkspaceRole | null) =>
  role === "owner" || role === "admin" || role === "member";

export const canDeleteProjects = (role: WorkspaceRole | null) =>
  role === "owner" || role === "admin";

export const formatProjectDeadline = (deadline: string | null) => {
  if (!deadline) return "No deadline";
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" }).format(new Date(deadline));
};

export const toProjectDeadlineIso = (value: string) =>
  value ? new Date(`${value}T12:00:00.000Z`).toISOString() : null;

export const toDateInputValue = (value: string | null) => value?.slice(0, 10) ?? "";
