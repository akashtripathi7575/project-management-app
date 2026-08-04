import { useEffect } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, Settings, Users } from "lucide-react";
import { WorkspaceAvatar } from "@/components/workspace-avatar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useWorkspaceMembersQuery,
  useWorkspaceQuery,
} from "@/hooks/use-workspaces";
import { useAuth } from "@/provider/auth-context";
import { useWorkspace } from "@/provider/workspace-context";
import {
  capitalizeRole,
  formatWorkspaceDate,
  getWorkspaceRole,
  isPopulatedUser,
} from "@/lib/workspace-utils";

export default function WorkspaceDetailsPage() {
  const { workspaceId } = useParams();
  const { user } = useAuth();
  const { selectWorkspace } = useWorkspace();
  const workspaceQuery = useWorkspaceQuery(workspaceId);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);
  const workspace = workspaceQuery.data?.workspace;

  useEffect(() => {
    if (workspace) selectWorkspace(workspace);
  }, [selectWorkspace, workspace]);

  if (workspaceQuery.isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (workspaceQuery.isError || !workspace) {
    return (
      <Card className="mx-auto max-w-xl items-center py-12 text-center">
        <CardContent className="space-y-4">
          <h1 className="text-xl font-semibold">Workspace unavailable</h1>
          <p className="text-sm text-muted-foreground">
            It may have been deleted, or you may not have access.
          </p>
          <Button asChild variant="outline">
            <Link to="/dashboard/workspaces">Back to workspaces</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const role = getWorkspaceRole(workspace, user?.id);
  const ownerName = isPopulatedUser(workspace.owner)
    ? workspace.owner.name
    : "Workspace owner";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Button asChild variant="ghost" className="self-start">
          <Link to="/dashboard/workspaces">
            <ArrowLeft className="size-4" />
            All workspaces
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={`/dashboard/workspaces/${workspace._id}/settings`}>
            <Settings className="size-4" />
            Workspace settings
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-start gap-4">
            <WorkspaceAvatar color={workspace.color} name={workspace.name} />
            <div className="min-w-0">
              <CardTitle className="text-2xl">{workspace.name}</CardTitle>
              <CardDescription className="mt-2">
                {workspace.description || "No description yet."}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 border-t pt-6 text-sm sm:grid-cols-3">
          <div>
            <p className="text-muted-foreground">Your role</p>
            <p className="mt-1 font-medium">{capitalizeRole(role)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Owner</p>
            <p className="mt-1 font-medium">{ownerName}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Created</p>
            <p className="mt-1 font-medium">{formatWorkspaceDate(workspace.createdAt)}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Users className="size-5" />
            <CardTitle>Members</CardTitle>
          </div>
          <CardDescription>People who currently have access to this workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          {membersQuery.isLoading && (
            <div className="space-y-3">
              {[0, 1].map((item) => (
                <Skeleton key={item} className="h-14 w-full" />
              ))}
            </div>
          )}
          {membersQuery.isError && (
            <p className="text-sm text-destructive">Could not load workspace members.</p>
          )}
          {membersQuery.data && (
            <div className="divide-y">
              {membersQuery.data.members.map((member) => {
                const memberUser = member.user;
                const memberId =
                  typeof memberUser === "string"
                    ? memberUser
                    : memberUser.id ?? memberUser._id ?? memberUser.email;
                const memberName = isPopulatedUser(memberUser)
                  ? memberUser.name
                  : "Workspace member";

                return (
                  <div key={memberId} className="flex items-center gap-3 py-4 first:pt-0 last:pb-0">
                    <Avatar>
                      {isPopulatedUser(memberUser) && (
                        <AvatarImage src={memberUser.profilePicture} alt={memberName} />
                      )}
                      <AvatarFallback>{memberName.charAt(0).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{memberName}</p>
                      {isPopulatedUser(memberUser) && (
                        <p className="truncate text-xs text-muted-foreground">{memberUser.email}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">{capitalizeRole(member.role)}</p>
                      <p className="text-xs text-muted-foreground">Joined {formatWorkspaceDate(member.joinedAt)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
