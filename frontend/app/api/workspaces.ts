import {
  deleteData,
  fetchData,
  patchData,
  postData,
  updateData,
} from "@/lib/fetch-util";
import type {
  InvitationRole,
  Workspace,
  WorkspaceInvitation,
  WorkspaceMember,
} from "@/types";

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

export interface CreateWorkspaceInvitationInput {
  email: string;
  role: InvitationRole;
}

export interface WorkspaceInvitationResponse {
  message?: string;
  invitation: WorkspaceInvitation;
  emailSent?: boolean;
  invitationUrl?: string;
}

export interface WorkspaceInvitationsResponse {
  invitations: WorkspaceInvitation[];
}

export interface UpdateWorkspaceMemberRoleInput {
  role: InvitationRole;
}

export interface WorkspaceMemberResponse {
  message: string;
  member: WorkspaceMember;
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
  invite: (workspaceId: string, input: CreateWorkspaceInvitationInput) =>
    postData<WorkspaceInvitationResponse>(
      `/workspaces/${workspaceId}/invitations`,
      input,
    ),
  invitations: (workspaceId: string) =>
    fetchData<WorkspaceInvitationsResponse>(
      `/workspaces/${workspaceId}/invitations`,
    ),
  revokeInvitation: (workspaceId: string, invitationId: string) =>
    deleteData<DeleteWorkspaceResponse>(
      `/workspaces/${workspaceId}/invitations/${invitationId}`,
    ),
  previewInvitation: (token: string) =>
    fetchData<WorkspaceInvitationResponse>(`/invitations/${token}`),
  acceptInvitation: (token: string) =>
    postData<WorkspaceResponse>(`/invitations/${token}/accept`, {}),
  updateMemberRole: (
    workspaceId: string,
    memberId: string,
    input: UpdateWorkspaceMemberRoleInput,
  ) =>
    patchData<WorkspaceMemberResponse>(
      `/workspaces/${workspaceId}/members/${memberId}/role`,
      input,
    ),
  removeMember: (workspaceId: string, memberId: string) =>
    deleteData<DeleteWorkspaceResponse>(
      `/workspaces/${workspaceId}/members/${memberId}`,
    ),
};
