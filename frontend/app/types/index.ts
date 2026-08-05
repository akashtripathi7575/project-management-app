export interface User {
    id: string;
    _id?: string;
    email: string;
    name: string;
    createdAt?: string;
    isEmailVerified?: boolean;
    updatedAt?: string;
    profilePicture?: string;
}

export type WorkspaceRole = "admin" | "member" | "owner" | "viewer";
export type InvitationRole = Exclude<WorkspaceRole, "owner">;
export type WorkspaceInvitationStatus =
    | "pending"
    | "accepted"
    | "revoked"
    | "expired";

export interface WorkspaceMember {
    user: User | string;
    role: WorkspaceRole;
    joinedAt: string;
}

export interface Workspace {
    _id: string;
    name: string;
    description: string;
    owner: User | string;
    color: string;
    members: WorkspaceMember[];
    createdAt: string;
    updatedAt: string;
}

export interface WorkspaceInvitation {
    _id: string;
    workspace: Pick<Workspace, "_id" | "name" | "color"> | string;
    email: string;
    role: InvitationRole;
    invitedBy: User | string;
    expiresAt: string;
    status: WorkspaceInvitationStatus;
    acceptedBy?: User | string | null;
    acceptedAt?: string | null;
    createdAt: string;
    updatedAt: string;
}

export type ProjectStatus = "active" | "on-hold" | "completed" | "archived";

export interface Project {
    _id: string;
    name: string;
    description: string;
    workspace: Pick<Workspace, "_id" | "name" | "color"> | string;
    status: ProjectStatus;
    deadline: string | null;
    color: string;
    createdBy: User | string;
    createdAt: string;
    updatedAt: string;
    totalTasks?: number;
    completedTasks?: number;
    progress?: number;
}

export type TaskStatus = "todo" | "in-progress" | "review" | "done";
export type TaskPriority = "low" | "medium" | "high" | "critical";

export interface Task {
    _id: string;
    title: string;
    description: string;
    project: Pick<Project, "_id" | "name" | "color" | "status"> | string;
    workspace: string;
    status: TaskStatus;
    priority: TaskPriority;
    assignees: User[];
    dueDate: string | null;
    labels: string[];
    createdBy: User | string;
    order: number;
    createdAt: string;
    updatedAt: string;
    __v: number;
    subtasks: TaskSubtask[];
}

export interface TaskSubtask {
    _id: string;
    title: string;
    completed: boolean;
    createdBy: User | string;
    createdAt: string;
    completedAt: string | null;
}

export interface TaskComment {
    _id: string;
    task: string;
    project: string;
    workspace: string;
    author: User | string;
    body: string;
    editedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export type TaskActivityType = "task_created" | "status_changed" | "priority_changed" | "assignees_changed" | "due_date_changed" | "comment_added" | "subtask_completed";
export interface TaskActivity {
    _id: string;
    task: string;
    project: string;
    workspace: string;
    actor: User | string;
    action: TaskActivityType;
    metadata: Record<string, unknown>;
    createdAt: string;
}

export type NotificationType =
    | "task-assigned"
    | "task-status-changed"
    | "comment-added"
    | "workspace-invitation"
    | "invitation-accepted"
    | "member-role-changed"
    | "member-removed"
    | "task-due-soon";

export interface FlowDeskNotification {
    _id: string;
    recipient: string;
    actor?: string | null;
    workspace?: string | null;
    type: NotificationType;
    title: string;
    message: string;
    link?: string | null;
    relatedEntity?: {
        task?: string;
        project?: string;
        comment?: string;
        invitation?: string;
        user?: string;
    };
    isRead: boolean;
    readAt?: string | null;
    createdAt: string;
    updatedAt: string;
}
