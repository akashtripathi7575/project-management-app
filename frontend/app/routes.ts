import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
    route("health", "routes/health.ts"),
    index("routes/root/home.tsx"),
    route("invitations/:token", "routes/invitations/invitation.tsx"),
    layout("routes/auth/auth-layout.tsx", [
        route("sign-in", "routes/auth/sign-in.tsx"),
        route("sign-up", "routes/auth/sign-up.tsx"),
        route("forgot-password", "routes/auth/forgot-password.tsx"),
        route("reset-password", "routes/auth/reset-password.tsx"),
        route("verify-email", "routes/auth/verify-email.tsx"),
    ]),
    layout("routes/dashboard/dashboard-layout.tsx", [
        route("dashboard/settings", "routes/dashboard/settings.tsx"),
        route("dashboard/archived", "routes/dashboard/archived.tsx"),
        route("dashboard", "routes/dashboard/dashboard.tsx"),
        route("dashboard/workspaces", "routes/dashboard/workspaces.tsx"),
        route("dashboard/members", "routes/dashboard/members.tsx"),
        route("dashboard/projects", "routes/dashboard/projects.tsx"),
        route("dashboard/my-tasks", "routes/dashboard/my-tasks.tsx"),
        route("dashboard/notifications", "routes/dashboard/notifications.tsx"),
        route("dashboard/tasks/:taskId", "routes/dashboard/task-details.tsx"),
        route("dashboard/projects/:projectId", "routes/dashboard/project-details.tsx"),
        route("dashboard/projects/:projectId/settings", "routes/dashboard/project-settings.tsx"),
        route("dashboard/workspaces/:workspaceId", "routes/dashboard/workspace-details.tsx"),
        route("dashboard/workspaces/:workspaceId/settings", "routes/dashboard/workspace-settings.tsx"),
    ]),
] satisfies RouteConfig;
