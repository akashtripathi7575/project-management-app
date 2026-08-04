import { deleteData, fetchData, patchData, postData } from "@/lib/fetch-util";
import type { Project, ProjectStatus } from "@/types";

export interface ProjectInput {
  name: string;
  description?: string;
  status?: ProjectStatus;
  deadline?: string | null;
  color?: string;
}

export type UpdateProjectInput = Partial<ProjectInput>;

export interface ProjectFilters {
  status?: ProjectStatus | "all";
  search?: string;
  sort?: "created" | "deadline";
  order?: "asc" | "desc";
}

export interface ProjectResponse { message?: string; project: Project }
export interface ProjectsResponse { projects: Project[] }
export interface DeleteProjectResponse { message: string }

const toQuery = (filters: ProjectFilters = {}) => {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== "all") params.set("status", filters.status);
  if (filters.search?.trim()) params.set("search", filters.search.trim());
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.order) params.set("order", filters.order);
  const query = params.toString();
  return query ? `?${query}` : "";
};

export const projectApi = {
  list: (workspaceId: string, filters?: ProjectFilters) =>
    fetchData<ProjectsResponse>(`/workspaces/${workspaceId}/projects${toQuery(filters)}`),
  get: (projectId: string) => fetchData<ProjectResponse>(`/projects/${projectId}`),
  create: (workspaceId: string, input: ProjectInput) =>
    postData<ProjectResponse>(`/workspaces/${workspaceId}/projects`, input),
  update: (projectId: string, input: UpdateProjectInput) =>
    patchData<ProjectResponse>(`/projects/${projectId}`, input),
  delete: (projectId: string) => deleteData<DeleteProjectResponse>(`/projects/${projectId}`),
};
