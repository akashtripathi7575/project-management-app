import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import {
  defaultWorkspaceFormValues,
  WorkspaceFormFields,
  type WorkspaceFormData,
} from "@/components/workspace-form-fields";
import { useCreateWorkspaceMutation } from "@/hooks/use-workspaces";
import { getApiErrorMessage } from "@/lib/fetch-util";
import { WorkspaceFormSchema } from "@/lib/schema";
import { useWorkspace } from "@/provider/workspace-context";

interface CreateWorkspaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateWorkspaceDialog({
  open,
  onOpenChange,
}: CreateWorkspaceDialogProps) {
  const { selectWorkspace } = useWorkspace();
  const createWorkspace = useCreateWorkspaceMutation();
  const form = useForm<WorkspaceFormData>({
    resolver: zodResolver(WorkspaceFormSchema),
    defaultValues: defaultWorkspaceFormValues,
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (createWorkspace.isPending) return;
    if (!nextOpen) form.reset(defaultWorkspaceFormValues);
    onOpenChange(nextOpen);
  };

  const handleSubmit = (values: WorkspaceFormData) => {
    createWorkspace.mutate(values, {
      onSuccess: ({ workspace }) => {
        selectWorkspace(workspace);
        toast.success("Workspace created successfully.");
        form.reset(defaultWorkspaceFormValues);
        onOpenChange(false);
      },
      onError: (error) => {
        toast.error(getApiErrorMessage(error, "Could not create the workspace."));
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a workspace</DialogTitle>
          <DialogDescription>
            Give your team a shared place for projects and tasks.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-5">
            <WorkspaceFormFields form={form} />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={createWorkspace.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createWorkspace.isPending}>
                {createWorkspace.isPending ? "Creating..." : "Create workspace"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
