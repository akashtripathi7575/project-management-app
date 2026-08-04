import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { taskApi, type MoveTaskInput, type TaskFilters, type TaskInput, type UpdateTaskInput } from "@/api/tasks";
import { projectKeys } from "@/hooks/use-projects";

export const taskKeys = {
  all: ["tasks"] as const,
  project: (projectId: string) => [...taskKeys.all, "project", projectId] as const,
  list: (projectId: string, filters: TaskFilters) => [...taskKeys.project(projectId), filters] as const,
  mine: (workspaceId: string, filters: TaskFilters) => [...taskKeys.all, "mine", workspaceId, filters] as const,
  detail: (taskId: string) => [...taskKeys.all, "detail", taskId] as const,
};
export const useProjectTasksQuery = (projectId?: string, filters: TaskFilters = {}) => useQuery({
  queryKey: taskKeys.list(projectId ?? "", filters), queryFn: () => taskApi.listProject(projectId!, filters), enabled: Boolean(projectId),
});
export const useMyTasksQuery = (workspaceId?: string | null, filters: TaskFilters = {}) => useQuery({
  queryKey: taskKeys.mine(workspaceId ?? "", filters), queryFn: () => taskApi.listMine(workspaceId!, filters), enabled: Boolean(workspaceId),
});
const invalidateTaskContext = (queryClient: ReturnType<typeof useQueryClient>, projectId: string, workspaceId?: string) => {
  void queryClient.invalidateQueries({ queryKey: taskKeys.project(projectId) });
  void queryClient.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
  if (workspaceId) void queryClient.invalidateQueries({ queryKey: [...taskKeys.all, "mine", workspaceId] });
};
export const useCreateTaskMutation = (projectId: string, workspaceId?: string) => {
  const queryClient = useQueryClient(); return useMutation({ mutationFn: (input: TaskInput) => taskApi.create(projectId, input), onSuccess: ({ task }) => {
    queryClient.setQueryData(taskKeys.detail(task._id), { task }); invalidateTaskContext(queryClient, projectId, workspaceId);
  }});
};
export const useUpdateTaskMutation = (taskId: string, projectId: string, workspaceId?: string) => {
  const queryClient = useQueryClient(); return useMutation({ mutationFn: (input: UpdateTaskInput) => taskApi.update(taskId, input), onSuccess: (response) => {
    queryClient.setQueryData(taskKeys.detail(taskId), response); invalidateTaskContext(queryClient, projectId, workspaceId);
  }});
};
export const useMoveTaskMutation = (projectId: string, workspaceId?: string) => {
  const queryClient = useQueryClient(); return useMutation({ mutationFn: ({ taskId, input }: { taskId: string; input: MoveTaskInput }) => taskApi.move(taskId, input), onSuccess: () => invalidateTaskContext(queryClient, projectId, workspaceId) });
};
export const useDeleteTaskMutation = (projectId: string, workspaceId?: string) => {
  const queryClient = useQueryClient(); return useMutation({ mutationFn: (taskId: string) => taskApi.delete(taskId), onSuccess: (_, taskId) => {
    queryClient.removeQueries({ queryKey: taskKeys.detail(taskId) }); invalidateTaskContext(queryClient, projectId, workspaceId);
  }});
};
