import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  workspaceApi,
  type CreateWorkspaceInvitationInput,
  type UpdateWorkspaceMemberRoleInput,
} from "@/api/workspaces";
import { workspaceKeys } from "@/hooks/use-workspaces";

export const collaborationKeys = {
  invitations: (workspaceId: string) =>
    [...workspaceKeys.detail(workspaceId), "invitations"] as const,
  invitation: (token: string) => ["workspace-invitation", token] as const,
};

const invalidateWorkspaceCollaboration = (
  queryClient: ReturnType<typeof useQueryClient>,
  workspaceId: string,
) => {
  void queryClient.invalidateQueries({ queryKey: workspaceKeys.list() });
  void queryClient.invalidateQueries({ queryKey: workspaceKeys.detail(workspaceId) });
  void queryClient.invalidateQueries({ queryKey: workspaceKeys.members(workspaceId) });
};

export const useWorkspaceInvitationsQuery = (
  workspaceId?: string,
  enabled = true,
) =>
  useQuery({
    queryKey: collaborationKeys.invitations(workspaceId ?? ""),
    queryFn: () => workspaceApi.invitations(workspaceId!),
    enabled: Boolean(workspaceId) && enabled,
  });

export const useInvitationPreviewQuery = (token?: string) =>
  useQuery({
    queryKey: collaborationKeys.invitation(token ?? ""),
    queryFn: () => workspaceApi.previewInvitation(token!),
    enabled: Boolean(token),
    retry: false,
  });

export const useCreateWorkspaceInvitationMutation = (workspaceId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateWorkspaceInvitationInput) =>
      workspaceApi.invite(workspaceId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: collaborationKeys.invitations(workspaceId),
      });
    },
  });
};

export const useRevokeWorkspaceInvitationMutation = (workspaceId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (invitationId: string) =>
      workspaceApi.revokeInvitation(workspaceId, invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: collaborationKeys.invitations(workspaceId),
      });
    },
  });
};

export const useAcceptWorkspaceInvitationMutation = (token: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => workspaceApi.acceptInvitation(token),
    onSuccess: (response) => {
      queryClient.setQueryData(
        workspaceKeys.detail(response.workspace._id),
        response,
      );
      invalidateWorkspaceCollaboration(queryClient, response.workspace._id);
      void queryClient.invalidateQueries({
        queryKey: collaborationKeys.invitation(token),
      });
    },
  });
};

export const useUpdateWorkspaceMemberRoleMutation = (workspaceId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      memberId,
      input,
    }: {
      memberId: string;
      input: UpdateWorkspaceMemberRoleInput;
    }) => workspaceApi.updateMemberRole(workspaceId, memberId, input),
    onSuccess: () => invalidateWorkspaceCollaboration(queryClient, workspaceId),
  });
};

export const useRemoveWorkspaceMemberMutation = (workspaceId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (memberId: string) =>
      workspaceApi.removeMember(workspaceId, memberId),
    onSuccess: () => invalidateWorkspaceCollaboration(queryClient, workspaceId),
  });
};
