import { useMemo, useState } from "react";
import { CalendarDays, FolderKanban, Plus, Search } from "lucide-react";
import { Link } from "react-router";
import { CreateProjectDialog } from "@/components/create-project-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useProjectsQuery } from "@/hooks/use-projects";
import { canCreateOrEditProjects, formatProjectDeadline, PROJECT_STATUS_LABELS } from "@/lib/project-utils";
import { getWorkspaceRole, isPopulatedUser } from "@/lib/workspace-utils";
import { useAuth } from "@/provider/auth-context";
import { useWorkspace } from "@/provider/workspace-context";
import type { ProjectStatus } from "@/types";

export default function ProjectsPage() {
  const { user } = useAuth();
  const { selectedWorkspace, isLoading: workspaceLoading } = useWorkspace();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ProjectStatus | "all">("all");
  const [sort, setSort] = useState<"created" | "deadline">("created");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [createOpen, setCreateOpen] = useState(false);
  const filters = useMemo(() => ({ search, status, sort, order }), [order, search, sort, status]);
  const projectsQuery = useProjectsQuery(selectedWorkspace?._id, filters);
  const role = selectedWorkspace ? getWorkspaceRole(selectedWorkspace, user?.id) : null;
  const canCreate = canCreateOrEditProjects(role);

  if (workspaceLoading) return <ProjectGridSkeleton />;
  if (!selectedWorkspace) return <EmptyState title="Create a workspace first" description="Projects live inside workspaces. Create or join one to begin." />;

  const projects = projectsQuery.data?.projects ?? [];
  return <div className="mx-auto max-w-7xl space-y-6">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-sm font-medium text-blue-600">{selectedWorkspace.name}</p><h1 className="mt-1 text-2xl font-bold tracking-tight">Projects</h1><p className="mt-1 text-muted-foreground">Focused outcomes for the selected workspace.</p></div>
      {canCreate && <Button onClick={() => setCreateOpen(true)}><Plus className="size-4" />New project</Button>}
    </div>
    <div className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-[1fr_auto_auto]">
      <label className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" placeholder="Search projects" aria-label="Search projects" /></label>
      <select value={status} onChange={(event) => setStatus(event.target.value as ProjectStatus | "all")} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filter by status"><option value="all">All statuses</option>{Object.entries(PROJECT_STATUS_LABELS).filter(([value]) => value !== "archived").map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <select value={`${sort}:${order}`} onChange={(event) => { const [field, direction] = event.target.value.split(":"); setSort(field as typeof sort); setOrder(direction as typeof order); }} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Sort projects"><option value="created:desc">Newest created</option><option value="created:asc">Oldest created</option><option value="deadline:asc">Deadline soonest</option><option value="deadline:desc">Deadline latest</option></select>
    </div>
    {projectsQuery.isLoading ? <ProjectGridSkeleton /> : projectsQuery.isError ? <EmptyState title="Could not load projects" description="Check your connection and try again." action={<Button variant="outline" onClick={() => projectsQuery.refetch()}>Try again</Button>} /> : projects.length === 0 ? <EmptyState title={search || status !== "all" ? "No matching projects" : "No projects yet"} description={search || status !== "all" ? "Change your search or filters to see more." : canCreate ? "Create the first project for this workspace." : "A workspace collaborator has not created a project yet."} action={canCreate && !search && status === "all" ? <Button onClick={() => setCreateOpen(true)}><Plus className="size-4" />Create project</Button> : undefined} /> : <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">{projects.map((project) => <Link key={project._id} to={`/dashboard/projects/${project._id}`} className="group min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Card className="h-full min-w-0 overflow-hidden transition-shadow group-hover:shadow-md"><CardContent className="min-w-0 space-y-4 p-5"><div className="flex min-w-0 items-start gap-3"><span className="mt-1 size-3 shrink-0 rounded-full" style={{ backgroundColor: project.color }} /><div className="min-w-0"><h2 className="truncate font-semibold group-hover:text-blue-700">{project.name}</h2><p className="mt-1 line-clamp-2 min-h-10 text-sm text-muted-foreground">{project.description || "No description"}</p></div></div><div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-xs"><span className="rounded-full bg-muted px-2.5 py-1 font-medium">{PROJECT_STATUS_LABELS[project.status]}</span><span className="flex min-w-0 items-center gap-1 text-muted-foreground"><CalendarDays className="size-3.5 shrink-0" /><span className="truncate">{formatProjectDeadline(project.deadline)}</span></span></div><p className="truncate border-t pt-3 text-xs text-muted-foreground">Created by {isPopulatedUser(project.createdBy) ? project.createdBy.name : "a workspace member"} · Open the project to manage tasks</p></CardContent></Card></Link>)}</div>}
    <CreateProjectDialog workspaceId={selectedWorkspace._id} open={createOpen} onOpenChange={setCreateOpen} />
  </div>;
}

function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) { return <Card><CardContent className="flex min-h-64 flex-col items-center justify-center p-8 text-center"><span className="flex size-12 items-center justify-center rounded-2xl bg-muted"><FolderKanban className="size-6" /></span><h2 className="mt-4 font-semibold">{title}</h2><p className="mt-2 max-w-md text-sm text-muted-foreground">{description}</p>{action && <div className="mt-5">{action}</div>}</CardContent></Card>; }
function ProjectGridSkeleton() { return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[1,2,3].map((item) => <Skeleton key={item} className="h-48 w-full" />)}</div>; }
