import type { ComponentType } from "react";
import {
  ArrowRightLeft,
  BellRing,
  Clock3,
  MailPlus,
  MessageSquare,
  Shield,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FlowDeskNotification, NotificationType } from "@/types";

const notificationIcons: Record<NotificationType, ComponentType<{ className?: string }>> = {
  "task-assigned": UserPlus,
  "task-status-changed": ArrowRightLeft,
  "comment-added": MessageSquare,
  "workspace-invitation": MailPlus,
  "invitation-accepted": UserCheck,
  "member-role-changed": Shield,
  "member-removed": UserMinus,
  "task-due-soon": Clock3,
};

const relativeTime = (value: string) => {
  const elapsedSeconds = Math.round((new Date(value).getTime() - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const ranges: Array<[number, Intl.RelativeTimeFormatUnit]> = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [7, "day"],
    [4.345, "week"],
    [12, "month"],
    [Infinity, "year"],
  ];
  let valueInUnit = elapsedSeconds;
  for (const [range, unit] of ranges) {
    if (Math.abs(valueInUnit) < range) return formatter.format(Math.round(valueInUnit), unit);
    valueInUnit /= range;
  }
  return formatter.format(0, "second");
};

interface NotificationItemProps {
  notification: FlowDeskNotification;
  compact?: boolean;
  onOpen: () => void;
  onDelete?: () => void;
}

export function NotificationItem({ notification, compact = false, onOpen, onDelete }: NotificationItemProps) {
  const Icon = notificationIcons[notification.type] ?? BellRing;
  return (
    <div className={cn("group relative flex min-w-0 gap-3", compact ? "p-3" : "p-4 sm:p-5", !notification.isRead && "bg-blue-50/60 dark:bg-blue-950/20")}>
      <button
        type="button"
        className="absolute inset-0 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
        onClick={onOpen}
        aria-label={`${notification.isRead ? "Open" : "Mark read and open"}: ${notification.title}`}
      />
      <span className={cn("pointer-events-none relative z-10 mt-0.5 flex shrink-0 items-center justify-center rounded-full", compact ? "size-8" : "size-10", notification.isRead ? "bg-muted text-muted-foreground" : "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-200")}>
        <Icon className={compact ? "size-4" : "size-5"} aria-hidden="true" />
      </span>
      <div className={cn("relative z-10 min-w-0 flex-1 pointer-events-none", onDelete && "pr-9")}>
        <div className="flex min-w-0 items-start gap-2">
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{notification.title}</p>
          {!notification.isRead && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />}
        </div>
        <p className={cn("mt-1 break-words text-muted-foreground", compact ? "line-clamp-2 text-xs leading-5" : "text-sm leading-6")}>{notification.message}</p>
        <time className="mt-1.5 block text-xs text-muted-foreground" dateTime={notification.createdAt} title={new Date(notification.createdAt).toLocaleString()}>{relativeTime(notification.createdAt)}</time>
      </div>
      {onDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="relative z-20 ml-auto shrink-0 text-muted-foreground hover:text-destructive"
          onClick={onDelete}
          aria-label={`Delete ${notification.title}`}
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}
