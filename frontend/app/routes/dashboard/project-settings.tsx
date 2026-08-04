import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AlertTriangle, ArrowLeft, LockKeyhole } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { ProjectFormFields, type ProjectFormData } from "@/components/project-form-fields";
import { useDeleteProjectMutation, useProjectQuery, useUpdateProjectMutation } from "@/hooks/use-projects";
import { getApiErrorMessage } from "@/lib/fetch-util";
import { canCreateOrEditProjects, canDeleteProjects, getProjectWorkspaceId, toDateInputValue, toProjectDeadlineIso } from "@/lib/project-utils";
import { ProjectFormSchema } from "@/lib/schema";
import { getWorkspaceRole } from "@/lib/workspace-utils";
import { useAuth } from "@/provider/auth-context";
import { useWorkspace } from "@/provider/workspace-context";

export default function ProjectSettingsPage() {
  const { projectId = "" } = useParams(); const navigate = useNavigate(); const { user } = useAuth(); const { workspaces } = useWorkspace();
  const query = useProjectQuery(projectId); const project = query.data?.project; const workspaceId = project ? getProjectWorkspaceId(project.workspace) : undefined; const workspace = workspaces.find((item) => item._id === workspaceId); const role = workspace ? getWorkspaceRole(workspace, user?.id) : null;
  const update = useUpdateProjectMutation(projectId, workspaceId); const remove = useDeleteProjectMutation(projectId, workspaceId);
  const form = useForm<ProjectFormData>({ resolver: zodResolver(ProjectFormSchema), defaultValues: { name: "", description: "", status: "active", deadline: "", color: "#2563EB" } });
  useEffect(() => { if (project) form.reset({ name: project.name, description: project.description, status: project.status, deadline: toDateInputValue(project.deadline), color: project.color }); }, [form, project]);
  if (query.isLoading) return <p className="text-muted-foreground">Loading project settings...</p>;
  if (!project || query.isError) return <Card><CardContent className="py-12 text-center">Project unavailable.</CardContent></Card>;
  const canEdit = canCreateOrEditProjects(role); const canDelete = canDeleteProjects(role);
  const submit = (values: ProjectFormData) => update.mutate({ ...values, deadline: toProjectDeadlineIso(values.deadline) }, { onSuccess: ({ project: next }) => { form.reset({ ...values, deadline: toDateInputValue(next.deadline) }); toast.success("Project updated successfully."); }, onError: (error) => toast.error(getApiErrorMessage(error, "Could not update the project.")) });
  const deleteProject = () => remove.mutate(undefined, { onSuccess: () => { toast.success("Project deleted successfully."); navigate("/dashboard/projects", { replace: true }); }, onError: (error) => toast.error(getApiErrorMessage(error, "Could not delete the project.")) });
  return <div className="mx-auto max-w-3xl space-y-6"><Button asChild variant="ghost"><Link to={`/dashboard/projects/${project._id}`}><ArrowLeft className="size-4" />Project details</Link></Button><div><h1 className="text-2xl font-bold">Project settings</h1><p className="mt-1 text-muted-foreground">Manage {project.name}.</p></div>{canEdit ? <Card><CardHeader><CardTitle>General information</CardTitle><CardDescription>Update this project&apos;s scope, status, and deadline.</CardDescription></CardHeader><CardContent><Form {...form}><form onSubmit={form.handleSubmit(submit)} className="space-y-5"><ProjectFormFields form={form} /><div className="flex justify-end"><Button type="submit" disabled={update.isPending || !form.formState.isDirty}>{update.isPending ? "Saving..." : "Save changes"}</Button></div></form></Form></CardContent></Card> : <Card><CardHeader><CardTitle className="flex items-center gap-2"><LockKeyhole className="size-5" />Read-only project</CardTitle><CardDescription>Viewers can read projects but cannot change them.</CardDescription></CardHeader></Card>}{canDelete && <Card className="border-destructive/40"><CardHeader><CardTitle className="flex items-center gap-2 text-destructive"><AlertTriangle className="size-5" />Danger zone</CardTitle><CardDescription>Deleting a project cannot be undone.</CardDescription></CardHeader><CardContent><AlertDialog><AlertDialogTrigger asChild><Button variant="destructive">Delete project</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete “{project.name}”?</AlertDialogTitle><AlertDialogDescription>This permanently deletes the project. Workspace members and unrelated data are not affected.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={(event) => { event.preventDefault(); deleteProject(); }} disabled={remove.isPending}>{remove.isPending ? "Deleting..." : "Delete project"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></CardContent></Card>}</div>;
}
