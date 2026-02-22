import type { Workspace } from "@/types";
import { useState } from "react";
import { useAuth } from "@/provider/auth-context";
import {
  LayoutDashboard,
  FolderOpen,
  CheckSquare,
  Users,
  Archive,
  Settings,
  Workflow,
  ChevronsRight,
} from "lucide-react";
import { Link } from "react-router";
import { Button } from "../ui/button";

export const SidebarComponent = ({
  currentWorkspace,
}: {
  currentWorkspace: Workspace | null;
}) => {
  const { user, logout } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const navItems = [
    { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { title: "Workspaces", href: "/dashboard/workspaces", icon: FolderOpen },
    { title: "My Tasks", href: "/dashboard/my-tasks", icon: CheckSquare },
    { title: "Members", href: "/dashboard/members", icon: Users },
    { title: "Achieved", href: "/dashboard/achieved", icon: Archive },
    { title: "Settings", href: "/dashboard/settings", icon: Settings },
  ];

  return (
    <div
      className={`flex flex-col border-r bg-sidebar transition-all duration-300 ${isCollapsed ? "w-16 md:w-20" : "w-16 md:w-60"}`}
    >
      <div className="flex h-14 items-center border-b px-4 md-4">
        <Link to="/dashboard" className="flex items-center gap-2">
          {!isCollapsed && (
            <div className="flex items-center gap-2">
              <Workflow className="size-6 text-blue-600" />
              <span className="font-semibold text-lg hidden md:block">
                FlowDesk
              </span>
            </div>
          )}

          {isCollapsed && <Workflow className="size-6 text-blue-600" />}
        </Link>
        <Button
          variant={"ghost"}
          size="icon"
          className="ml-auto hidden md:block"
          onClick={() => setIsCollapsed(!isCollapsed)}
        >
          {isCollapsed ? (
            <ChevronsRight className="size-4" />
          ) : (
            <ChevronsRight className="size-4 rotate-180" />
          )}
        </Button>
      </div>
    </div>
  );
};
