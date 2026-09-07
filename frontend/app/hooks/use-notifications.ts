import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/fetch-util";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  notificationApi,
  type NotificationFilters,
} from "@/api/notifications";

export const notificationKeys = {
  all: ["notifications"] as const,
  lists: () => [...notificationKeys.all, "list"] as const,
  list: (filters: NotificationFilters) => [...notificationKeys.lists(), filters] as const,
  unreadCount: () => [...notificationKeys.all, "unread-count"] as const,
};

const invalidateNotifications = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
};

export const useNotificationsQuery = (
  filters: NotificationFilters,
  options: { poll?: boolean } = {},
) => useQuery({
  queryKey: notificationKeys.list(filters),
  queryFn: () => notificationApi.list(filters),
  refetchInterval: options.poll ? 60_000 : false,
});

export const useUnreadNotificationCountQuery = () => useQuery({
  queryKey: notificationKeys.unreadCount(),
  queryFn: notificationApi.unreadCount,
  refetchInterval: 30_000,
});

export const useMarkNotificationReadMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationApi.markRead,
    onSuccess: () => invalidateNotifications(queryClient),
    onError: (error) => toast.error(getApiErrorMessage(error, "Could not update notification.")),
  });
};

export const useMarkAllNotificationsReadMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationApi.markAllRead,
    onSuccess: () => invalidateNotifications(queryClient),
    onError: (error) => toast.error(getApiErrorMessage(error, "Could not update notification.")),
  });
};

export const useDeleteNotificationMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationApi.delete,
    onSuccess: () => invalidateNotifications(queryClient),
    onError: (error) => toast.error(getApiErrorMessage(error, "Could not update notification.")),
  });
};
