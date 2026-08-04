import { CalendarClock, CheckCircle2, FolderKanban, PlayCircle } from "lucide-react";
import { Link } from "react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useProjectsQuery } from "@/hooks/use-projects";
import { useWorkspace } from "@/provider/workspace-context";

const Dashboard = () => {
  const { selectedWorkspace, isLoading: workspaceLoading } = useWorkspace();
  const projectsQuery = useProjectsQuery(selectedWorkspace?._id, { sort: "created", order: "desc" });
  if (workspaceLoading) return <Skeleton className="h-56 w-full" />;
  if (!selectedWorkspace) return <div><h1 className="text-2xl font-bold">Dashboard</h1><p className="mt-2 text-muted-foreground">Create or join a workspace to see project activity.</p></div>;
  const projects = projectsQuery.data?.projects ?? [];
  const now = Date.now(); const week = now + 7 * 24 * 60 * 60 * 1000;
  const stats = [
    [FolderKanban, "Total projects", projects.length],
    [PlayCircle, "Active", projects.filter((project) => project.status === "active").length],
    [CheckCircle2, "Completed", projects.filter((project) => project.status === "completed").length],
    [CalendarClock, "Due in 7 days", projects.filter((project) => project.deadline && new Date(project.deadline).getTime() >= now && new Date(project.deadline).getTime() <= week && !["completed", "archived"].includes(project.status)).length],
  ] as const;
  return <div className="mx-auto max-w-7xl space-y-6"><div><p className="text-sm font-medium text-blue-600">{selectedWorkspace.name}</p><h1 className="mt-1 text-2xl font-bold">Dashboard</h1><p className="mt-1 text-muted-foreground">A live snapshot of workspace projects.</p></div>{projectsQuery.isLoading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(([,label]) => <Skeleton key={label} className="h-28" />)}</div> : projectsQuery.isError ? <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Project metrics are temporarily unavailable.</CardContent></Card> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(([Icon,label,value]) => <Card key={label}><CardHeader className="flex-row items-center justify-between pb-2"><CardTitle className="text-sm font-medium">{label}</CardTitle><Icon className="size-4 text-muted-foreground" /></CardHeader><CardContent><p className="text-3xl font-bold">{value}</p></CardContent></Card>)}</div>}<Card><CardContent className="flex flex-col items-start justify-between gap-3 p-6 sm:flex-row sm:items-center"><div><h2 className="font-semibold">Keep planning in one place</h2><p className="mt-1 text-sm text-muted-foreground">Browse projects, adjust priorities, or create the next outcome.</p></div><Link to="/dashboard/projects" className="text-sm font-medium text-blue-700 hover:underline">View projects →</Link></CardContent></Card></div>;
};

export default Dashboard;
