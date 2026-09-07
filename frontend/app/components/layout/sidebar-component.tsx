import type { Workspace } from "@/types";
import { cn } from "@/lib/utils";
import { useState } from "react";
import {
  Archive,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  LayoutDashboard,
  Settings,
  Users,
  Workflow,
  FolderKanban,
  Bell,
} from "lucide-react";
import { Link, NavLink } from "react-router";
import { Button } from "../ui/button";

const navItems = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    available: true,
  },
  {
    title: "Projects",
    href: "/dashboard/projects",
    icon: FolderKanban,
    available: true,
  },
  {
    title: "Workspaces",
    href: "/dashboard/workspaces",
    icon: FolderOpen,
    available: true,
  },
  {
    title: "My Tasks",
    href: "/dashboard/my-tasks",
    icon: CheckSquare,
    available: true,
  },
  {
    title: "Members",
    href: "/dashboard/members",
    icon: Users,
    available: true,
  },
  {
    title: "Notifications",
    href: "/dashboard/notifications",
    icon: Bell,
    available: true,
  },
  {
    title: "Archived",
    href: "/dashboard/archived",
    icon: Archive,
    available: true,
  },
  {
    title: "Settings",
    href: "/dashboard/settings",
    icon: Settings,
    available: true,
  },
] as const;

export const SidebarComponent = ({
  currentWorkspace,
}: {
  currentWorkspace: Workspace | null;
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "relative z-40 flex min-h-screen shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground transition-[width] duration-300",
        isCollapsed ? "w-16 md:w-[4.5rem]" : "w-16 md:w-60",
      )}
    >
      <div className="relative h-14 border-b">
        <div
          className={cn(
            "flex h-full min-w-0 items-center overflow-hidden px-3 md:px-4",
            isCollapsed && "md:justify-center md:px-0",
          )}
        >
          <Link
            to="/dashboard"
            className="flex min-w-0 items-center gap-2"
            aria-label="FlowDesk dashboard"
          >
            <Workflow className="size-6 shrink-0 text-blue-600" />
            {!isCollapsed && (
              <span className="hidden truncate text-lg font-semibold md:block">
                FlowDesk
              </span>
            )}
          </Link>
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-full hidden w-8 items-center justify-center md:flex">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="pointer-events-auto z-10 size-8 -translate-x-1/2 rounded-full border bg-background shadow-sm hover:bg-accent"
            onClick={() => setIsCollapsed((collapsed) => !collapsed)}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!isCollapsed}
          >
            {isCollapsed ? (
              <ChevronRight className="size-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="size-4" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-2" aria-label="Dashboard navigation">
        {navItems.map((item) => {
          const Icon = item.icon;

          if (!item.available) {
            return (
              <div
                key={item.href}
                className="flex h-10 cursor-not-allowed items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground opacity-60"
                title={`${item.title} is coming soon`}
                aria-disabled="true"
              >
                <Icon className="size-5 shrink-0" />
                {!isCollapsed && (
                  <>
                    <span className="hidden truncate md:block">{item.title}</span>
                    <span className="ml-auto hidden text-[10px] uppercase tracking-wide md:block">
                      Soon
                    </span>
                  </>
                )}
              </div>
            );
          }

          return (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.href === "/dashboard"}
              title={item.title}
              aria-label={item.title}
              className={({ isActive }) =>
                cn(
                  "flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  isCollapsed && "md:justify-center md:px-0",
                  isActive &&
                    "bg-sidebar-accent text-sidebar-accent-foreground",
                )
              }
            >
              <Icon className="size-5 shrink-0" />
              {!isCollapsed && (
                <span className="hidden truncate md:block">{item.title}</span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {!isCollapsed && currentWorkspace && (
        <div className="hidden border-t p-4 md:block">
          <p className="text-xs text-muted-foreground">Current workspace</p>
          <p className="truncate text-sm font-medium">{currentWorkspace.name}</p>
        </div>
      )}
    </aside>
  );
};
