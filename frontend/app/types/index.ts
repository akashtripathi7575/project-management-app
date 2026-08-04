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
