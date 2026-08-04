import { deleteData, fetchData, postData, updateData } from "@/lib/fetch-util";
import type { Workspace, WorkspaceMember } from "@/types";

export interface CreateWorkspaceInput {
  name: string;
  description?: string;
  color?: string;
}

export type UpdateWorkspaceInput = Partial<CreateWorkspaceInput>;

export interface WorkspaceResponse {
  message?: string;
  workspace: Workspace;
}

export interface WorkspacesResponse {
  workspaces: Workspace[];
}

export interface WorkspaceMembersResponse {
  members: WorkspaceMember[];
}

export interface DeleteWorkspaceResponse {
  message: string;
}

export const workspaceApi = {
  list: () => fetchData<WorkspacesResponse>("/workspaces"),
  get: (workspaceId: string) =>
    fetchData<WorkspaceResponse>(`/workspaces/${workspaceId}`),
  members: (workspaceId: string) =>
    fetchData<WorkspaceMembersResponse>(`/workspaces/${workspaceId}/members`),
  create: (input: CreateWorkspaceInput) =>
    postData<WorkspaceResponse>("/workspaces", input),
  update: (workspaceId: string, input: UpdateWorkspaceInput) =>
    updateData<WorkspaceResponse>(`/workspaces/${workspaceId}`, input),
  delete: (workspaceId: string) =>
    deleteData<DeleteWorkspaceResponse>(`/workspaces/${workspaceId}`),
};
