import { deleteData, fetchData, patchData, postData } from "@/lib/fetch-util";
import type { Task, TaskActivity, TaskComment, TaskPriority, TaskStatus, TaskSubtask } from "@/types";

export interface TaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignees?: string[];
  dueDate?: string | null;
  labels?: string[];
  order?: number;
}
export type UpdateTaskInput = Partial<TaskInput>;
export interface MoveTaskInput {
  status: TaskStatus;
  version: number;
  previousTaskId?: string | null;
  nextTaskId?: string | null;
  order?: number;
}
export interface TaskFilters {
  status?: TaskStatus | "all";
  priority?: TaskPriority | "all";
  assignee?: string;
  dueFrom?: string;
  dueTo?: string;
  search?: string;
  sort?: "order" | "dueDate" | "createdAt" | "priority";
  order?: "asc" | "desc";
  includeCompleted?: boolean;
}
export interface TaskResponse { message?: string; task: Task }
export interface TasksResponse { tasks: Task[] }
export interface DeleteTaskResponse { message: string }
export interface SubtaskResponse { message?: string; subtask: TaskSubtask }
export interface CommentsResponse { comments: TaskComment[] }
export interface CommentResponse { message?: string; comment: TaskComment }
export interface ActivityResponse { activity: TaskActivity[] }

const toQuery = (filters: TaskFilters = {}) => {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== "all") params.set("status", filters.status);
  if (filters.priority && filters.priority !== "all") params.set("priority", filters.priority);
  if (filters.assignee) params.set("assignee", filters.assignee);
  if (filters.dueFrom) params.set("dueFrom", filters.dueFrom);
  if (filters.dueTo) params.set("dueTo", filters.dueTo);
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.order) params.set("order", filters.order);
  if (filters.includeCompleted !== undefined) params.set("includeCompleted", String(filters.includeCompleted));
  const query = params.toString(); return query ? `?${query}` : "";
};

export const taskApi = {
  listProject: (projectId: string, filters?: TaskFilters) => fetchData<TasksResponse>(`/projects/${projectId}/tasks${toQuery(filters)}`),
  listMine: (workspaceId: string, filters?: TaskFilters) => fetchData<TasksResponse>(`/workspaces/${workspaceId}/my-tasks${toQuery(filters)}`),
  get: (taskId: string) => fetchData<TaskResponse>(`/tasks/${taskId}`),
  create: (projectId: string, input: TaskInput) => postData<TaskResponse>(`/projects/${projectId}/tasks`, input),
  update: (taskId: string, input: UpdateTaskInput) => patchData<TaskResponse>(`/tasks/${taskId}`, input),
  move: (taskId: string, input: MoveTaskInput) => patchData<TaskResponse>(`/tasks/${taskId}/move`, input),
  delete: (taskId: string) => deleteData<DeleteTaskResponse>(`/tasks/${taskId}`),
  addSubtask: (taskId: string, title: string) => postData<SubtaskResponse>(`/tasks/${taskId}/subtasks`, { title }),
  updateSubtask: (taskId: string, subtaskId: string, input: { title?: string; completed?: boolean }) => patchData<SubtaskResponse>(`/tasks/${taskId}/subtasks/${subtaskId}`, input),
  deleteSubtask: (taskId: string, subtaskId: string) => deleteData<DeleteTaskResponse>(`/tasks/${taskId}/subtasks/${subtaskId}`),
  comments: (taskId: string) => fetchData<CommentsResponse>(`/tasks/${taskId}/comments`),
  createComment: (taskId: string, body: string) => postData<CommentResponse>(`/tasks/${taskId}/comments`, { body }),
  updateComment: (taskId: string, commentId: string, body: string) => patchData<CommentResponse>(`/tasks/${taskId}/comments/${commentId}`, { body }),
  deleteComment: (taskId: string, commentId: string) => deleteData<DeleteTaskResponse>(`/tasks/${taskId}/comments/${commentId}`),
  activity: (taskId: string) => fetchData<ActivityResponse>(`/tasks/${taskId}/activity`),
};
