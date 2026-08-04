import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { projectApi, type ProjectFilters, type ProjectInput, type UpdateProjectInput } from "@/api/projects";

export const projectKeys = {
  all: ["projects"] as const,
  workspace: (workspaceId: string) => [...projectKeys.all, "workspace", workspaceId] as const,
  list: (workspaceId: string, filters: ProjectFilters) => [...projectKeys.workspace(workspaceId), filters] as const,
  detail: (projectId: string) => [...projectKeys.all, "detail", projectId] as const,
};

export const useProjectsQuery = (workspaceId?: string | null, filters: ProjectFilters = {}) =>
  useQuery({
    queryKey: projectKeys.list(workspaceId ?? "", filters),
    queryFn: () => projectApi.list(workspaceId!, filters),
    enabled: Boolean(workspaceId),
  });

export const useProjectQuery = (projectId?: string) =>
  useQuery({
    queryKey: projectKeys.detail(projectId ?? ""),
    queryFn: () => projectApi.get(projectId!),
    enabled: Boolean(projectId),
  });

export const useCreateProjectMutation = (workspaceId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProjectInput) => projectApi.create(workspaceId, input),
    onSuccess: ({ project }) => {
      queryClient.setQueryData(projectKeys.detail(project._id), { project });
      void queryClient.invalidateQueries({ queryKey: projectKeys.workspace(workspaceId) });
    },
  });
};

export const useUpdateProjectMutation = (projectId: string, workspaceId?: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProjectInput) => projectApi.update(projectId, input),
    onSuccess: (response) => {
      queryClient.setQueryData(projectKeys.detail(projectId), response);
      if (workspaceId) void queryClient.invalidateQueries({ queryKey: projectKeys.workspace(workspaceId) });
    },
  });
};

export const useDeleteProjectMutation = (projectId: string, workspaceId?: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => projectApi.delete(projectId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: projectKeys.detail(projectId) });
      if (workspaceId) void queryClient.invalidateQueries({ queryKey: projectKeys.workspace(workspaceId) });
    },
  });
};
