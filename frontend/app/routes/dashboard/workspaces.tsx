import { useState } from "react";
import { Link } from "react-router";
import { AlertCircle, ArrowRight, Plus, Users } from "lucide-react";
import { CreateWorkspaceDialog } from "@/components/create-workspace-dialog";
import { WorkspaceAvatar } from "@/components/workspace-avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/provider/auth-context";
import { useWorkspace } from "@/provider/workspace-context";
import {
  capitalizeRole,
  formatWorkspaceDate,
  getWorkspaceRole,
} from "@/lib/workspace-utils";
import { cn } from "@/lib/utils";

const WorkspaceCardSkeleton = () => (
  <Card>
    <CardHeader>
      <Skeleton className="h-8 w-8 rounded-lg" />
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-4 w-full" />
    </CardHeader>
    <CardContent>
      <Skeleton className="h-9 w-full" />
    </CardContent>
  </Card>
);

export default function WorkspacesPage() {
  const { user } = useAuth();
  const {
    workspaces,
    selectedWorkspaceId,
    selectWorkspace,
    isLoading,
    isError,
    retryWorkspaces,
  } = useWorkspace();
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Workspaces</h1>
          <p className="mt-1 text-muted-foreground">
            Choose where your team plans and organizes its work.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" />
          Create workspace
        </Button>
      </div>

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <WorkspaceCardSkeleton key={item} />
          ))}
        </div>
      )}

      {!isLoading && isError && (
        <Card className="items-center py-12 text-center">
          <CardContent className="space-y-4">
            <AlertCircle className="mx-auto size-10 text-destructive" />
            <div>
              <h2 className="font-semibold">Could not load workspaces</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Check that the API is running and try again.
              </p>
            </div>
            <Button variant="outline" onClick={retryWorkspaces}>
              Try again
            </Button>
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && workspaces.length === 0 && (
        <Card className="items-center py-12 text-center">
          <CardContent className="max-w-md space-y-4">
            <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40">
              <Users className="size-6" />
            </div>
            <div>
              <h2 className="font-semibold">Create your first workspace</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Workspaces keep projects, tasks, and teammates organized in one place.
              </p>
            </div>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              Create workspace
            </Button>
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && workspaces.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {workspaces.map((workspace) => {
            const role = getWorkspaceRole(workspace, user?.id);
            const selected = workspace._id === selectedWorkspaceId;

            return (
              <Card
                key={workspace._id}
                className={cn(selected && "border-blue-500 ring-1 ring-blue-500/20")}
              >
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <WorkspaceAvatar color={workspace.color} name={workspace.name} />
                    <div className="min-w-0">
                      <CardTitle className="truncate">{workspace.name}</CardTitle>
                      <CardDescription>{capitalizeRole(role)}</CardDescription>
                    </div>
                  </div>
                  {selected && (
                    <CardAction>
                      <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                        Selected
                      </span>
                    </CardAction>
                  )}
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-5">
                  <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                    {workspace.description || "No description yet."}
                  </p>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{workspace.members.length} member{workspace.members.length === 1 ? "" : "s"}</span>
                    <span>Created {formatWorkspaceDate(workspace.createdAt)}</span>
                  </div>
                  <Button variant="outline" asChild className="mt-auto w-full">
                    <Link
                      to={`/dashboard/workspaces/${workspace._id}`}
                      onClick={() => selectWorkspace(workspace)}
                    >
                      Open workspace
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
