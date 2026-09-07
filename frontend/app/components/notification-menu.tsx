import { getSafeRedirectPath } from "@/lib/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { useNavigate } from "react-router";
import { NotificationItem } from "@/components/notification-item";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
  useUnreadNotificationCountQuery,
} from "@/hooks/use-notifications";

export function NotificationMenu() {
  const navigate = useNavigate();
  const preview = useNotificationsQuery({ page: 1, limit: 5 }, { poll: true });
  const unread = useUnreadNotificationCountQuery();
  const markRead = useMarkNotificationReadMutation();
  const markAll = useMarkAllNotificationsReadMutation();
  const unreadCount = unread.data?.unreadCount ?? 0;

  const openNotification = (notificationId: string, link?: string | null) => {
    const notification = preview.data?.notifications.find((item) => item._id === notificationId);
    if (notification && !notification.isRead) markRead.mutate(notificationId);
    if (link) navigate(getSafeRedirectPath(link));
    else navigate("/dashboard/notifications");
  };

  return (
    <DropdownMenu onOpenChange={(open) => { if (open) void preview.refetch(); }}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}>
          <Bell />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-4 text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden p-0">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div>
            <p className="font-semibold">Notifications</p>
            <p className="text-xs text-muted-foreground">{unreadCount ? `${unreadCount} unread` : "You’re all caught up"}</p>
          </div>
          {unreadCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
              <CheckCheck className="size-4" />Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-[min(28rem,65vh)] divide-y overflow-y-auto">
          {preview.isLoading ? (
            <div className="space-y-3 p-4">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-16" />)}</div>
          ) : preview.isError ? (
            <div className="p-6 text-center text-sm text-muted-foreground">Notifications are temporarily unavailable. <button type="button" className="font-medium text-blue-700 hover:underline" onClick={() => void preview.refetch()}>Try again</button></div>
          ) : preview.data?.notifications.length ? (
            preview.data.notifications.map((notification) => (
              <NotificationItem
                key={notification._id}
                notification={notification}
                compact
                onOpen={() => openNotification(notification._id, notification.link)}
              />
            ))
          ) : (
            <div className="p-8 text-center"><Bell className="mx-auto size-7 text-muted-foreground" /><p className="mt-3 text-sm font-medium">No notifications yet</p><p className="mt-1 text-xs text-muted-foreground">Workspace and task updates will appear here.</p></div>
          )}
        </div>
        <div className="border-t p-2">
          <Button variant="ghost" className="w-full" onClick={() => navigate("/dashboard/notifications")}>View all notifications</Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
