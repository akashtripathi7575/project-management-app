import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { taskApi, type MoveTaskInput, type TaskFilters, type TaskInput, type TasksResponse, type UpdateTaskInput } from "@/api/tasks";
import { projectKeys } from "@/hooks/use-projects";
import type { Task } from "@/types";

export const taskKeys = {
  all: ["tasks"] as const,
  project: (workspaceId: string, projectId: string) => [...taskKeys.all, "workspace", workspaceId, "project", projectId] as const,
  list: (workspaceId: string, projectId: string, filters: TaskFilters) => [...taskKeys.project(workspaceId, projectId), filters] as const,
  mine: (workspaceId: string, filters: TaskFilters) => [...taskKeys.all, "mine", workspaceId, filters] as const,
  detail: (taskId: string) => [...taskKeys.all, "detail", taskId] as const,
};
export const useProjectTasksQuery = (projectId?: string, workspaceId?: string, filters: TaskFilters = {}) => useQuery({
  queryKey: taskKeys.list(workspaceId ?? "", projectId ?? "", filters), queryFn: () => taskApi.listProject(projectId!, filters), enabled: Boolean(projectId && workspaceId),
});
export const useTaskQuery = (taskId?: string) => useQuery({
  queryKey: taskKeys.detail(taskId ?? ""), queryFn: () => taskApi.get(taskId!), enabled: Boolean(taskId),
});
export const useMyTasksQuery = (workspaceId?: string | null, filters: TaskFilters = {}) => useQuery({
  queryKey: taskKeys.mine(workspaceId ?? "", filters), queryFn: () => taskApi.listMine(workspaceId!, filters), enabled: Boolean(workspaceId),
});
const invalidateTaskContext = (queryClient: ReturnType<typeof useQueryClient>, projectId: string, workspaceId?: string) => {
  void queryClient.invalidateQueries({ queryKey: taskKeys.project(workspaceId ?? "", projectId) });
  void queryClient.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
  if (workspaceId) void queryClient.invalidateQueries({ queryKey: [...taskKeys.all, "mine", workspaceId] });
};

export const useTaskCollaboration = (taskId: string, projectId?: string, workspaceId?: string) => {
  const queryClient = useQueryClient();
  const refreshTask = () => {
    void queryClient.invalidateQueries({ queryKey: taskKeys.detail(taskId) });
    if (projectId && workspaceId) void queryClient.invalidateQueries({ queryKey: taskKeys.project(workspaceId, projectId) });
    if (workspaceId) void queryClient.invalidateQueries({ queryKey: [...taskKeys.all, "mine", workspaceId] });
  };
  const refreshComments = () => void queryClient.invalidateQueries({ queryKey: [...taskKeys.detail(taskId), "comments"] });
  const refreshActivity = () => void queryClient.invalidateQueries({ queryKey: [...taskKeys.detail(taskId), "activity"] });
  return {
    commentsQuery: useQuery({ queryKey: [...taskKeys.detail(taskId), "comments"], queryFn: () => taskApi.comments(taskId), enabled: Boolean(taskId) }),
    activityQuery: useQuery({ queryKey: [...taskKeys.detail(taskId), "activity"], queryFn: () => taskApi.activity(taskId), enabled: Boolean(taskId) }),
    addSubtask: useMutation({ mutationFn: (title: string) => taskApi.addSubtask(taskId, title), onSuccess: () => { refreshTask(); refreshActivity(); } }),
    updateSubtask: useMutation({ mutationFn: ({ subtaskId, input }: { subtaskId: string; input: { title?: string; completed?: boolean } }) => taskApi.updateSubtask(taskId, subtaskId, input), onSuccess: () => { refreshTask(); refreshActivity(); } }),
    deleteSubtask: useMutation({ mutationFn: (subtaskId: string) => taskApi.deleteSubtask(taskId, subtaskId), onSuccess: refreshTask }),
    createComment: useMutation({ mutationFn: (body: string) => taskApi.createComment(taskId, body), onSuccess: () => { refreshComments(); refreshActivity(); } }),
    updateComment: useMutation({ mutationFn: ({ commentId, body }: { commentId: string; body: string }) => taskApi.updateComment(taskId, commentId, body), onSuccess: refreshComments }),
    deleteComment: useMutation({ mutationFn: (commentId: string) => taskApi.deleteComment(taskId, commentId), onSuccess: refreshComments }),
  };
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
  const queryClient = useQueryClient();
  const replaceTask = (data: TasksResponse | undefined, replacement: Task) => data ? { ...data, tasks: data.tasks.map((task) => task._id === replacement._id ? replacement : task) } : data;
  return useMutation({
    mutationFn: ({ taskId, input }: { taskId: string; input: MoveTaskInput; optimistic: Pick<Task, "status" | "order"> }) => taskApi.move(taskId, input),
    onMutate: async ({ taskId, optimistic }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: taskKeys.project(workspaceId ?? "", projectId) }),
        workspaceId ? queryClient.cancelQueries({ queryKey: [...taskKeys.all, "mine", workspaceId] }) : Promise.resolve(),
      ]);
      const projectSnapshots = queryClient.getQueriesData<TasksResponse>({ queryKey: taskKeys.project(workspaceId ?? "", projectId) });
      const mineSnapshots = workspaceId ? queryClient.getQueriesData<TasksResponse>({ queryKey: [...taskKeys.all, "mine", workspaceId] }) : [];
      const detailSnapshot = queryClient.getQueryData<{ task: Task }>(taskKeys.detail(taskId));
      const optimisticReplace = (data: TasksResponse | undefined) => data ? { ...data, tasks: data.tasks.map((task) => task._id === taskId ? { ...task, ...optimistic } : task) } : data;
      for (const [key, data] of projectSnapshots) queryClient.setQueryData(key, optimisticReplace(data));
      for (const [key, data] of mineSnapshots) queryClient.setQueryData(key, optimisticReplace(data));
      if (detailSnapshot) queryClient.setQueryData(taskKeys.detail(taskId), { task: { ...detailSnapshot.task, ...optimistic } });
      return { projectSnapshots, mineSnapshots, detailSnapshot };
    },
    onError: (_error, { taskId }, context) => {
      for (const [key, data] of context?.projectSnapshots ?? []) queryClient.setQueryData(key, data);
      for (const [key, data] of context?.mineSnapshots ?? []) queryClient.setQueryData(key, data);
      if (context?.detailSnapshot) queryClient.setQueryData(taskKeys.detail(taskId), context.detailSnapshot);
    },
    onSuccess: ({ task }) => {
      for (const [key, data] of queryClient.getQueriesData<TasksResponse>({ queryKey: taskKeys.project(workspaceId ?? "", projectId) })) queryClient.setQueryData(key, replaceTask(data, task));
      if (workspaceId) for (const [key, data] of queryClient.getQueriesData<TasksResponse>({ queryKey: [...taskKeys.all, "mine", workspaceId] })) queryClient.setQueryData(key, replaceTask(data, task));
      queryClient.setQueryData(taskKeys.detail(task._id), { task });
    },
    onSettled: () => invalidateTaskContext(queryClient, projectId, workspaceId),
  });
};
export const useDeleteTaskMutation = (projectId: string, workspaceId?: string) => {
  const queryClient = useQueryClient(); return useMutation({ mutationFn: (taskId: string) => taskApi.delete(taskId), onSuccess: (_, taskId) => {
    queryClient.removeQueries({ queryKey: taskKeys.detail(taskId) }); invalidateTaskContext(queryClient, projectId, workspaceId);
  }});
};
