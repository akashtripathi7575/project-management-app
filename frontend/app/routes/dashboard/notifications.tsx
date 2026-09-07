import { getSafeRedirectPath } from "@/lib/navigation";
import { useEffect, useMemo, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useNavigate } from "react-router";
import { NotificationItem } from "@/components/notification-item";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useDeleteNotificationMutation,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
  useUnreadNotificationCountQuery,
} from "@/hooks/use-notifications";
import type { NotificationType } from "@/types";

const typeLabels: Record<NotificationType, string> = {
  "task-assigned": "Task assignments",
  "task-status-changed": "Task status changes",
  "comment-added": "Comments",
  "workspace-invitation": "Workspace invitations",
  "invitation-accepted": "Accepted invitations",
  "member-role-changed": "Role changes",
  "member-removed": "Member removals",
  "task-due-soon": "Due soon",
};

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [visibility, setVisibility] = useState<"all" | "unread">("all");
  const [type, setType] = useState<NotificationType | "all">("all");
  const filters = useMemo(() => ({ page, limit: 12, unreadOnly: visibility === "unread" ? true : undefined, type }), [page, type, visibility]);
  const query = useNotificationsQuery(filters, { poll: true });
  const unreadQuery = useUnreadNotificationCountQuery();
  const markRead = useMarkNotificationReadMutation();
  const markAll = useMarkAllNotificationsReadMutation();
  const deleteNotification = useDeleteNotificationMutation();
  const unreadCount = unreadQuery.data?.unreadCount ?? 0;

  useEffect(() => setPage(1), [type, visibility]);

  const openNotification = (notificationId: string, isRead: boolean, link?: string | null) => {
    if (!isRead) markRead.mutate(notificationId);
    if (link) navigate(getSafeRedirectPath(link));
  };

  const pagination = query.data?.pagination;
  const notifications = query.data?.notifications ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-blue-600">Account activity</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="mt-1 text-muted-foreground">Task and workspace updates that matter to you.</p>
        </div>
        <Button variant="outline" onClick={() => markAll.mutate()} disabled={unreadCount === 0 || markAll.isPending}>
          <CheckCheck className="size-4" />Mark all read
        </Button>
      </div>

      <div className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2">
        <select value={visibility} onChange={(event) => setVisibility(event.target.value as "all" | "unread")} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filter notifications by read status">
          <option value="all">All notifications</option>
          <option value="unread">Unread only ({unreadCount})</option>
        </select>
        <select value={type} onChange={(event) => setType(event.target.value as NotificationType | "all")} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filter notifications by type">
          <option value="all">All activity types</option>
          {Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      {query.isLoading ? (
        <div className="space-y-3">{[1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-28" />)}</div>
      ) : query.isError ? (
        <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Notifications are temporarily unavailable. <button type="button" className="font-medium text-blue-700 hover:underline" onClick={() => void query.refetch()}>Try again</button></CardContent></Card>
      ) : notifications.length === 0 ? (
        <Card><CardContent className="flex flex-col items-center py-14 text-center"><span className="flex size-12 items-center justify-center rounded-2xl bg-muted"><Bell className="size-6 text-muted-foreground" /></span><h2 className="mt-4 font-semibold">{visibility === "unread" ? "No unread notifications" : "No notifications yet"}</h2><p className="mt-2 max-w-md text-sm text-muted-foreground">{visibility === "unread" ? "You’re all caught up." : "Task assignments, comments, invitations, and membership changes will appear here."}</p></CardContent></Card>
      ) : (
        <div className="divide-y overflow-hidden rounded-xl border bg-card">
          {notifications.map((notification) => (
            <NotificationItem
              key={notification._id}
              notification={notification}
              onOpen={() => openNotification(notification._id, notification.isRead, notification.link)}
              onDelete={() => deleteNotification.mutate(notification._id)}
            />
          ))}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex flex-col items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 sm:flex-row">
          <p className="text-sm text-muted-foreground">Page {pagination.page} of {pagination.totalPages} · {pagination.total} notifications</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={!pagination.hasPreviousPage || query.isFetching} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button>
            <Button variant="outline" size="sm" disabled={!pagination.hasNextPage || query.isFetching} onClick={() => setPage((current) => current + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
