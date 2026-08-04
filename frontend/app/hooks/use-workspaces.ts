import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  workspaceApi,
  type CreateWorkspaceInput,
  type UpdateWorkspaceInput,
  type WorkspacesResponse,
} from "@/api/workspaces";

export const workspaceKeys = {
  all: ["workspaces"] as const,
  list: () => [...workspaceKeys.all, "list"] as const,
  detail: (workspaceId: string) =>
    [...workspaceKeys.all, "detail", workspaceId] as const,
  members: (workspaceId: string) =>
    [...workspaceKeys.all, "members", workspaceId] as const,
};

export const useWorkspacesQuery = () =>
  useQuery({
    queryKey: workspaceKeys.list(),
    queryFn: workspaceApi.list,
  });

export const useWorkspaceQuery = (workspaceId?: string) =>
  useQuery({
    queryKey: workspaceKeys.detail(workspaceId ?? ""),
    queryFn: () => workspaceApi.get(workspaceId!),
    enabled: Boolean(workspaceId),
  });

export const useWorkspaceMembersQuery = (workspaceId?: string) =>
  useQuery({
    queryKey: workspaceKeys.members(workspaceId ?? ""),
    queryFn: () => workspaceApi.members(workspaceId!),
    enabled: Boolean(workspaceId),
  });

export const useCreateWorkspaceMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateWorkspaceInput) => workspaceApi.create(input),
    onSuccess: (response) => {
      queryClient.setQueryData(workspaceKeys.detail(response.workspace._id), response);
      queryClient.setQueryData<WorkspacesResponse>(
        workspaceKeys.list(),
        (current) => ({
          workspaces: current
            ? [...current.workspaces, response.workspace]
            : [response.workspace],
        }),
      );
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.list() });
    },
  });
};

export const useUpdateWorkspaceMutation = (workspaceId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateWorkspaceInput) =>
      workspaceApi.update(workspaceId, input),
    onSuccess: (response) => {
      queryClient.setQueryData(workspaceKeys.detail(workspaceId), response);
      queryClient.setQueryData<WorkspacesResponse>(
        workspaceKeys.list(),
        (current) =>
          current
            ? {
                workspaces: current.workspaces.map((workspace) =>
                  workspace._id === workspaceId ? response.workspace : workspace,
                ),
              }
            : current,
      );
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.members(workspaceId) });
    },
  });
};

export const useDeleteWorkspaceMutation = (workspaceId: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => workspaceApi.delete(workspaceId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: workspaceKeys.detail(workspaceId) });
      queryClient.removeQueries({ queryKey: workspaceKeys.members(workspaceId) });
      queryClient.setQueryData<WorkspacesResponse>(
        workspaceKeys.list(),
        (current) =>
          current
            ? {
                workspaces: current.workspaces.filter(
                  (workspace) => workspace._id !== workspaceId,
                ),
              }
            : current,
      );
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.list() });
    },
  });
};
