import { useAuth } from "@/provider/auth-context";
import { Button } from "../ui/button";
import { Check, PlusCircle } from "lucide-react";
import { Link } from "react-router";
import { WorkspaceAvatar } from "../workspace-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { useWorkspace } from "@/provider/workspace-context";
import { Skeleton } from "../ui/skeleton";
import { NotificationMenu } from "../notification-menu";

interface HeaderProps {
  onCreateWorkspace: () => void;
}
export const Header = ({
  onCreateWorkspace,
}: HeaderProps) => {
  const { user, logout } = useAuth();
  const {
    workspaces,
    selectedWorkspace,
    selectWorkspace,
    isLoading: workspacesLoading,
  } = useWorkspace();
  return (
    <div className="bg-background sticky top-0 z-30 border-b">
      <div className="flex h-14 items-center justify-between px-4 sm:px-6 lg:px-8 py-4">
        {workspacesLoading ? (
          <Skeleton className="h-9 w-44" />
        ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="min-w-0 max-w-44 justify-start sm:max-w-56">
                {selectedWorkspace ? (
                    <>
                    {selectedWorkspace.color && (
                        <WorkspaceAvatar
                          color={selectedWorkspace.color}
                          name={selectedWorkspace.name}
                        />
                )}
                <span className="min-w-0 truncate font-medium">{selectedWorkspace?.name}</span>
                </>
                ) : (
                <span className="font-medium">No workspace selected</span>
                )}
            </Button>
         
          </DropdownMenuTrigger>

          <DropdownMenuContent>
            <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
                {workspaces.length === 0 && (
                  <DropdownMenuItem disabled>No workspaces yet</DropdownMenuItem>
                )}
                {workspaces.map((ws) => (
                    <DropdownMenuItem key={ws._id} onClick={() => selectWorkspace(ws)}>
                      <WorkspaceAvatar color={ws.color} name={ws.name} />
                      <span className="ml-2 min-w-0 flex-1 truncate">{ws.name}</span>
                      {selectedWorkspace?._id === ws._id && <Check className="size-4" />}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
                <DropdownMenuItem onClick={onCreateWorkspace}>
                    <PlusCircle className="w-4 h-4 mr-2"/>
                    <span>Create Workspace</span>
                </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/dashboard/workspaces">Manage workspaces</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        )}

        <div className="flex items-center gap-2">
          <NotificationMenu />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                aria-label="Open account menu"
              >
                <Avatar>
                  <AvatarImage src={user?.profilePicture} alt={user?.name} />
                  <AvatarFallback>
                    {user?.name?.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild><Link to="/dashboard/settings" className="font-semibold">My Account</Link></DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/dashboard/settings">Profile &amp; settings</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout}>Log Out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
};
