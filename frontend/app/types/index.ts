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
}
