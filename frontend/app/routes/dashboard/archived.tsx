import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useProjectsQuery, useUpdateProjectMutation, useDeleteProjectMutation } from "@/hooks/use-projects";
import { canCreateOrEditProjects, canDeleteProjects, formatProjectDeadline } from "@/lib/project-utils";
import { getWorkspaceRole } from "@/lib/workspace-utils";
import { getApiErrorMessage } from "@/lib/fetch-util";
import { useAuth } from "@/provider/auth-context";
import { useWorkspace } from "@/provider/workspace-context";
import type { Project, WorkspaceRole } from "@/types";

export default function ArchivedPage() {
  const { user } = useAuth();
  const { selectedWorkspace, isLoading } = useWorkspace();
  const [search, setSearch] = useState("");
  const query = useProjectsQuery(selectedWorkspace?._id, { status: "archived", search, sort: "created", order: "desc" });
  const role = selectedWorkspace ? getWorkspaceRole(selectedWorkspace, user?.id) : null;
  if (isLoading) return <Skeleton className="h-48" />;
  if (!selectedWorkspace) return <p>Select or create a workspace to view archived projects.</p>;
  return <div className="mx-auto max-w-7xl space-y-6">
    <div><p className="text-sm font-medium text-blue-600">{selectedWorkspace.name}</p><h1 className="mt-1 text-2xl font-bold">Archived projects</h1><p className="mt-1 text-muted-foreground">Restore projects to active status or review past work.</p></div>
    <Input aria-label="Search archived projects" placeholder="Search archived projects" value={search} onChange={(event) => setSearch(event.target.value)} />
    {query.isPending ? <Skeleton className="h-48" /> : query.isError ? <Card><CardContent className="space-y-3 p-8 text-center"><p>Could not load archived projects.</p><Button variant="outline" onClick={() => query.refetch()}>Try again</Button></CardContent></Card> : !query.data.projects.length ? <Card><CardContent className="p-12 text-center"><h2 className="font-semibold">{search ? "No matching projects" : "No archived projects"}</h2><p className="mt-2 text-sm text-muted-foreground">{search ? "Try another search." : "Projects archived from project settings will appear here."}</p></CardContent></Card> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{query.data.projects.map((project) => <ArchivedCard key={project._id} project={project} workspaceId={selectedWorkspace._id} role={role} />)}</div>}
  </div>;
}

function ArchivedCard({ project, workspaceId, role }: { project: Project; workspaceId: string; role: WorkspaceRole | null }) {
  const restore = useUpdateProjectMutation(project._id, workspaceId);
  const remove = useDeleteProjectMutation(project._id, workspaceId);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const busy = restore.isPending || remove.isPending;
  return <Card className="min-w-0"><CardContent className="space-y-4 p-5">
    <Link to={`/dashboard/projects/${project._id}`} className="flex min-w-0 items-center gap-3 font-semibold hover:text-blue-700"><span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: project.color }} /><span className="truncate">{project.name}</span></Link>
    <p className="line-clamp-2 text-sm text-muted-foreground">{project.description || "No description"}</p>
    <span className="inline-block rounded-full bg-muted px-2.5 py-1 text-xs font-medium">Archived</span>
    <div className="space-y-1"><p className="text-xs text-muted-foreground">{project.completedTasks ?? 0} of {project.totalTasks ?? 0} tasks complete · {project.progress ?? 0}%</p><progress className="h-2 w-full accent-blue-600" aria-label={`${project.name} progress`} value={project.progress ?? 0} max={100} /></div>
    <div className="space-y-1 text-xs text-muted-foreground"><p>Deadline: {formatProjectDeadline(project.deadline)}</p><p>Created: {formatProjectDeadline(project.createdAt)}</p><p>Updated: {formatProjectDeadline(project.updatedAt)}</p></div>
    <div className="flex flex-wrap gap-2 border-t pt-3">
      <Button asChild size="sm" variant="outline"><Link to={`/dashboard/projects/${project._id}`}>View details &amp; progress</Link></Button>
      {canCreateOrEditProjects(role) && <Button size="sm" disabled={busy} onClick={() => restore.mutate({ status: "active" }, { onSuccess: () => toast.success("Project restored to active."), onError: (error) => toast.error(getApiErrorMessage(error)) })}>{restore.isPending ? "Restoring..." : "Restore"}</Button>}
      {canDeleteProjects(role) && <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}><AlertDialogTrigger asChild><Button size="sm" variant="destructive" disabled={busy}>Delete</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete “{project.name}” permanently?</AlertDialogTitle><AlertDialogDescription>The project and its tasks, comments, and activity will be permanently deleted. This cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); remove.mutate(undefined, { onSuccess: () => { setConfirmOpen(false); toast.success("Project permanently deleted."); }, onError: (error) => toast.error(getApiErrorMessage(error)) }); }}>{remove.isPending ? "Deleting..." : "Permanently delete"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>}
    </div>
  </CardContent></Card>;
}
