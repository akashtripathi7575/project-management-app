import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router";
import { AlertTriangle, ArrowLeft, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import {
  WorkspaceFormFields,
  type WorkspaceFormData,
} from "@/components/workspace-form-fields";
import {
  useDeleteWorkspaceMutation,
  useUpdateWorkspaceMutation,
  useWorkspaceQuery,
} from "@/hooks/use-workspaces";
import { getApiErrorMessage } from "@/lib/fetch-util";
import { WorkspaceFormSchema } from "@/lib/schema";
import { capitalizeRole, getWorkspaceRole } from "@/lib/workspace-utils";
import { useAuth } from "@/provider/auth-context";
import { useWorkspace } from "@/provider/workspace-context";

export default function WorkspaceSettingsPage() {
  const { workspaceId = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { selectWorkspace, handleWorkspaceDeleted } = useWorkspace();
  const workspaceQuery = useWorkspaceQuery(workspaceId);
  const updateWorkspace = useUpdateWorkspaceMutation(workspaceId);
  const deleteWorkspace = useDeleteWorkspaceMutation(workspaceId);
  const workspace = workspaceQuery.data?.workspace;
  const role = workspace ? getWorkspaceRole(workspace, user?.id) : null;
  const canEdit = role === "owner" || role === "admin";
  const canDelete = role === "owner";

  const form = useForm<WorkspaceFormData>({
    resolver: zodResolver(WorkspaceFormSchema),
    defaultValues: { name: "", description: "", color: "#2563EB" },
  });

  useEffect(() => {
    if (!workspace) return;

    form.reset({
      name: workspace.name,
      description: workspace.description,
      color: workspace.color,
    });
  }, [form, workspace]);

  const handleUpdate = (values: WorkspaceFormData) => {
    updateWorkspace.mutate(values, {
      onSuccess: ({ workspace: updatedWorkspace }) => {
        selectWorkspace(updatedWorkspace);
        form.reset({
          name: updatedWorkspace.name,
          description: updatedWorkspace.description,
          color: updatedWorkspace.color,
        });
        toast.success("Workspace updated successfully.");
      },
      onError: (error) => {
        toast.error(getApiErrorMessage(error, "Could not update the workspace."));
      },
    });
  };

  const handleDelete = () => {
    deleteWorkspace.mutate(undefined, {
      onSuccess: () => {
        handleWorkspaceDeleted(workspaceId);
        toast.success("Workspace deleted successfully.");
        navigate("/dashboard/workspaces", { replace: true });
      },
      onError: (error) => {
        toast.error(getApiErrorMessage(error, "Could not delete the workspace."));
      },
    });
  };

  if (workspaceQuery.isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-96 w-full" />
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

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <Button asChild variant="ghost">
        <Link to={`/dashboard/workspaces/${workspace._id}`}>
          <ArrowLeft className="size-4" />
          Workspace details
        </Link>
      </Button>

      <div>
        <h1 className="text-2xl font-bold tracking-tight">Workspace settings</h1>
        <p className="mt-1 text-muted-foreground">
          Your role: {capitalizeRole(role)}
        </p>
      </div>

      {canEdit ? (
        <Card>
          <CardHeader>
            <CardTitle>General information</CardTitle>
            <CardDescription>
              Update how this workspace appears throughout FlowDesk.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleUpdate)} className="space-y-5">
                <WorkspaceFormFields form={form} />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={updateWorkspace.isPending || !form.formState.isDirty}
                  >
                    {updateWorkspace.isPending ? "Saving..." : "Save changes"}
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <LockKeyhole className="size-5" />
              <CardTitle>Read-only settings</CardTitle>
            </div>
            <CardDescription>
              Only workspace owners and admins can change these settings.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-sm text-muted-foreground">Name</p>
              <p className="mt-1 font-medium">{workspace.name}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Color</p>
              <div className="mt-1 flex items-center gap-2 font-medium">
                <span className="size-4 rounded-full" style={{ backgroundColor: workspace.color }} />
                {workspace.color}
              </div>
            </div>
            <div className="sm:col-span-2">
              <p className="text-sm text-muted-foreground">Description</p>
              <p className="mt-1 font-medium">{workspace.description || "No description"}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {canDelete && (
        <Card className="border-destructive/40">
          <CardHeader>
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="size-5" />
              <CardTitle>Danger zone</CardTitle>
            </div>
            <CardDescription>
              Deleting a workspace cannot be undone.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive">Delete workspace</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete “{workspace.name}”?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently deletes the workspace. It will not delete users
                    or unrelated data.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={deleteWorkspace.isPending}>
                    Cancel
                  </AlertDialogCancel>
                  <AlertDialogAction
                    disabled={deleteWorkspace.isPending}
                    onClick={(event) => {
                      event.preventDefault();
                      handleDelete();
                    }}
                  >
                    {deleteWorkspace.isPending ? "Deleting..." : "Delete workspace"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
