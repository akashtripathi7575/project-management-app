import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { defaultProjectFormValues, ProjectFormFields, type ProjectFormData } from "@/components/project-form-fields";
import { useCreateProjectMutation } from "@/hooks/use-projects";
import { getApiErrorMessage } from "@/lib/fetch-util";
import { toProjectDeadlineIso } from "@/lib/project-utils";
import { ProjectFormSchema } from "@/lib/schema";

export function CreateProjectDialog({ workspaceId, open, onOpenChange }: { workspaceId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const mutation = useCreateProjectMutation(workspaceId);
  const form = useForm<ProjectFormData>({ resolver: zodResolver(ProjectFormSchema), defaultValues: defaultProjectFormValues });
  const close = (next: boolean) => { if (mutation.isPending) return; if (!next) form.reset(defaultProjectFormValues); onOpenChange(next); };
  const submit = (values: ProjectFormData) => mutation.mutate({ ...values, deadline: toProjectDeadlineIso(values.deadline) }, {
    onSuccess: () => { toast.success("Project created successfully."); form.reset(defaultProjectFormValues); onOpenChange(false); },
    onError: (error) => toast.error(getApiErrorMessage(error, "Could not create the project.")),
  });
  return <Dialog open={open} onOpenChange={close}><DialogContent><DialogHeader><DialogTitle>Create a project</DialogTitle><DialogDescription>Plan a focused outcome inside the selected workspace.</DialogDescription></DialogHeader><Form {...form}><form className="space-y-5" onSubmit={form.handleSubmit(submit)}><ProjectFormFields form={form} /><DialogFooter><Button type="button" variant="outline" onClick={() => close(false)}>Cancel</Button><Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Creating..." : "Create project"}</Button></DialogFooter></form></Form></DialogContent></Dialog>;
}
