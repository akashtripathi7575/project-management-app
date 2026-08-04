import type { User, Workspace, WorkspaceRole } from "@/types";

export const getUserId = (user: User | string) =>
  typeof user === "string" ? user : user.id ?? user._id ?? "";

export const isPopulatedUser = (user: User | string): user is User =>
  typeof user !== "string";

export const getWorkspaceRole = (
  workspace: Workspace,
  userId?: string,
): WorkspaceRole | null => {
  if (!userId) return null;

  return (
    workspace.members.find((member) => getUserId(member.user) === userId)?.role ??
    null
  );
};

export const formatWorkspaceDate = (value?: string) => {
  if (!value) return "Unknown";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";

  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

export const capitalizeRole = (role: WorkspaceRole | null) =>
  role ? `${role.charAt(0).toUpperCase()}${role.slice(1)}` : "No access";
