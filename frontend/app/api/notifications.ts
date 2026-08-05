import { deleteData, fetchData, patchData } from "@/lib/fetch-util";
import type { FlowDeskNotification, NotificationType } from "@/types";

export interface NotificationFilters {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
  type?: NotificationType | "all";
}

export interface NotificationPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface NotificationsResponse {
  notifications: FlowDeskNotification[];
  pagination: NotificationPagination;
}

export interface UnreadCountResponse { unreadCount: number }
export interface NotificationResponse { message: string; notification: FlowDeskNotification }
export interface NotificationMutationResponse { message: string; updatedCount?: number }

const toQuery = (filters: NotificationFilters = {}) => {
  const params = new URLSearchParams();
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));
  if (filters.unreadOnly !== undefined) params.set("unreadOnly", String(filters.unreadOnly));
  if (filters.type && filters.type !== "all") params.set("type", filters.type);
  const query = params.toString();
  return query ? `?${query}` : "";
};

export const notificationApi = {
  list: (filters?: NotificationFilters) =>
    fetchData<NotificationsResponse>(`/notifications${toQuery(filters)}`),
  unreadCount: () => fetchData<UnreadCountResponse>("/notifications/unread-count"),
  markRead: (notificationId: string) =>
    patchData<NotificationResponse>(`/notifications/${notificationId}/read`, {}),
  markAllRead: () =>
    patchData<NotificationMutationResponse>("/notifications/read-all", {}),
  delete: (notificationId: string) =>
    deleteData<NotificationMutationResponse>(`/notifications/${notificationId}`),
};
