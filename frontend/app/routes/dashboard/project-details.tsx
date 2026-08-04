import { ArrowLeft, CalendarDays, Settings } from "lucide-react";
import { Link, useParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useProjectQuery } from "@/hooks/use-projects";
import { canCreateOrEditProjects, formatProjectDeadline, getProjectWorkspaceId, PROJECT_STATUS_LABELS } from "@/lib/project-utils";
import { getWorkspaceRole, isPopulatedUser } from "@/lib/workspace-utils";
import { useAuth } from "@/provider/auth-context";
import { useWorkspace } from "@/provider/workspace-context";
import { KanbanBoard } from "@/components/kanban-board";

export default function ProjectDetailsPage() {
  const { projectId = "" } = useParams();
  const { user } = useAuth();
  const { workspaces } = useWorkspace();
  const query = useProjectQuery(projectId);
  if (query.isLoading) return <div className="mx-auto max-w-4xl space-y-4"><Skeleton className="h-8 w-40" /><Skeleton className="h-72 w-full" /></div>;
  const project = query.data?.project;
  if (query.isError || !project) return <Unavailable />;
  const workspaceId = getProjectWorkspaceId(project.workspace);
  const workspace = workspaces.find((item) => item._id === workspaceId);
  const role = workspace ? getWorkspaceRole(workspace, user?.id) : null;
  return <div className="mx-auto max-w-7xl space-y-6"><div className="flex items-center justify-between gap-3"><Button asChild variant="ghost"><Link to="/dashboard/projects"><ArrowLeft className="size-4" />Projects</Link></Button>{canCreateOrEditProjects(role) && <Button asChild variant="outline"><Link to={`/dashboard/projects/${project._id}/settings`}><Settings className="size-4" />Settings</Link></Button>}</div><Card><CardHeader><div className="flex items-start gap-3"><span className="mt-2 size-4 rounded-full" style={{ backgroundColor: project.color }} /><div className="min-w-0"><CardTitle className="break-words text-2xl">{project.name}</CardTitle><CardDescription className="mt-1">{typeof project.workspace === "string" ? workspace?.name : project.workspace.name}</CardDescription></div></div></CardHeader><CardContent className="space-y-6"><p className="leading-7 text-muted-foreground">{project.description || "No description has been added."}</p><div className="grid gap-4 border-y py-5 sm:grid-cols-3 lg:grid-cols-5"><Detail label="Status" value={PROJECT_STATUS_LABELS[project.status]} /><Detail label="Deadline" value={formatProjectDeadline(project.deadline)} icon={<CalendarDays className="size-4" />} /><Detail label="Created by" value={isPopulatedUser(project.createdBy) ? project.createdBy.name : "Workspace member"} /><Detail label="Created" value={formatProjectDeadline(project.createdAt)} /><Detail label="Last updated" value={formatProjectDeadline(project.updatedAt)} /></div><div><div className="flex items-center justify-between text-sm"><span className="font-medium">Task progress</span><span className="text-muted-foreground">{project.completedTasks ?? 0} of {project.totalTasks ?? 0} done</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Project task progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={project.progress ?? 0}><div className="h-full rounded-full bg-blue-600 transition-[width]" style={{ width: `${project.progress ?? 0}%` }} /></div></div></CardContent></Card>{workspace ? <KanbanBoard projectId={project._id} workspace={workspace} role={role} userId={user?.id} /> : <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Workspace details are unavailable for this project.</CardContent></Card>}</div>;
}
function Detail({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) { return <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 flex items-center gap-1.5 font-medium">{icon}{value}</p></div>; }
function Unavailable() { return <Card className="mx-auto max-w-xl"><CardContent className="py-12 text-center"><h1 className="font-semibold">Project unavailable</h1><p className="mt-2 text-sm text-muted-foreground">It may have been deleted, or you may not have access.</p><Button asChild variant="outline" className="mt-5"><Link to="/dashboard/projects">Back to projects</Link></Button></CardContent></Card>; }
