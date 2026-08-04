import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, CalendarDays, GripVertical, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { TaskDialog } from "@/components/task-dialog";
import { useDeleteTaskMutation, useMoveTaskMutation, useProjectTasksQuery } from "@/hooks/use-tasks";
import { getApiErrorMessage } from "@/lib/fetch-util";
import { cn } from "@/lib/utils";
import { formatTaskDate, TASK_PRIORITY_LABELS, TASK_STATUSES, TASK_STATUS_LABELS, canManageTasks } from "@/lib/task-utils";
import { getUserId } from "@/lib/workspace-utils";
import type { Task, TaskPriority, TaskStatus, Workspace, WorkspaceRole } from "@/types";

const priorityStyle: Record<TaskPriority, string> = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-blue-50 text-blue-700",
  high: "bg-amber-50 text-amber-700",
  critical: "bg-red-50 text-red-700",
};
const ordered = (tasks: Task[]) => [...tasks].sort((left, right) => left.order - right.order || left._id.localeCompare(right._id));
const columnId = (status: TaskStatus) => `column:${status}`;

function KanbanColumn({ status, tasks, canManage, children, onAdd }: { status: TaskStatus; tasks: Task[]; canManage: boolean; children: React.ReactNode; onAdd: () => void }) {
  const { isOver, setNodeRef } = useDroppable({ id: columnId(status), data: { type: "column", status } });
  return <div ref={setNodeRef} className={cn("min-w-[17rem] rounded-xl border bg-muted/20 transition-colors xl:min-w-0", isOver && "border-blue-400 bg-blue-50/50")}>
    <div className="flex items-center justify-between border-b px-3 py-3"><div className="flex items-center gap-2"><h3 className="text-sm font-semibold">{TASK_STATUS_LABELS[status]}</h3><span className="rounded-full bg-background px-2 py-0.5 text-xs text-muted-foreground">{tasks.length}</span></div>{canManage && <Button type="button" variant="ghost" size="icon" className="size-7" onClick={onAdd} aria-label={`Add task to ${TASK_STATUS_LABELS[status]}`}><Plus className="size-4" /></Button>}</div>
    <SortableContext items={tasks.map((task) => task._id)} strategy={verticalListSortingStrategy}><div className="min-h-28 space-y-3 p-3">{children}{tasks.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">Drop a task here or create one.</p>}</div></SortableContext>
  </div>;
}

function TaskCard({ task, status, role, userId, canManage, moving, overlay = false, onEdit, onDelete, onMove }: { task: Task; status: TaskStatus; role: WorkspaceRole | null; userId?: string; canManage: boolean; moving: boolean; overlay?: boolean; onEdit?: () => void; onDelete?: () => void; onMove?: (direction: -1 | 1) => void }) {
  const canDelete = role === "owner" || role === "admin" || (role === "member" && getUserId(task.createdBy) === userId);
  return <article className={cn("rounded-lg border bg-background p-3 shadow-sm", overlay && "w-72 rotate-1 border-blue-300 shadow-xl")}>
    <div className="flex items-start justify-between gap-2"><div className="min-w-0">{overlay ? <p className="break-words text-sm font-medium">{task.title}</p> : <Link to={`/dashboard/tasks/${task._id}`} className="break-words text-sm font-medium hover:text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">{task.title}</Link>}<div><span className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${priorityStyle[task.priority]}`}>{TASK_PRIORITY_LABELS[task.priority]}</span></div></div>{canManage && !overlay && <div className="flex shrink-0">{onEdit && <Button type="button" variant="ghost" size="icon" className="size-7" onClick={onEdit} aria-label={`Edit ${task.title}`}><Pencil className="size-3.5" /></Button>}{canDelete && onDelete && <AlertDialog><AlertDialogTrigger asChild><Button type="button" variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-destructive" aria-label={`Delete ${task.title}`}><Trash2 className="size-3.5" /></Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete task?</AlertDialogTitle><AlertDialogDescription>This permanently removes “{task.title}”. The project and workspace will not be changed.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={onDelete}>Delete task</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>}</div>}</div>
    {task.description && <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">{task.description}</p>}
    <div className="mt-3 flex flex-wrap gap-1">{task.labels.map((label) => <span key={label} className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{label}</span>)}</div>
    <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2 text-[11px] text-muted-foreground"><span className="inline-flex min-w-0 items-center gap-1"><CalendarDays className="size-3" />{formatTaskDate(task.dueDate)}</span><span className="inline-flex items-center gap-1"><UserRound className="size-3" />{task.assignees.length}</span></div>
    {canManage && !overlay && onMove && <div className="mt-2 flex justify-between"><Button type="button" variant="ghost" size="sm" className="h-7 px-2" disabled={status === "todo" || moving} onClick={() => onMove(-1)}><ArrowLeft className="size-3.5" /><span className="sr-only">Move {task.title} left</span></Button><Button type="button" variant="ghost" size="sm" className="h-7 px-2" disabled={status === "done" || moving} onClick={() => onMove(1)}><span className="sr-only">Move {task.title} right</span><ArrowRight className="size-3.5" /></Button></div>}
  </article>;
}

function SortableTaskCard(props: Omit<React.ComponentProps<typeof TaskCard>, "overlay">) {
  const { attributes, isDragging, listeners, setNodeRef, transform, transition } = useSortable({ id: props.task._id, data: { type: "task", task: props.task } });
  return <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("kanban-sortable relative", isDragging && "opacity-30")}>
    {props.canManage && <button type="button" className="absolute left-1/2 top-1 z-10 -translate-x-1/2 cursor-grab rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 group-hover:opacity-100" aria-label={`Drag ${props.task.title}`} {...attributes} {...listeners}><GripVertical className="size-3.5" /></button>}
    <TaskCard {...props} />
  </div>;
}

export function KanbanBoard({ projectId, workspace, role, userId }: { projectId: string; workspace: Workspace; role: WorkspaceRole | null; userId?: string }) {
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState<TaskPriority | "all">("all");
  const [createStatus, setCreateStatus] = useState<TaskStatus | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const filters = useMemo(() => ({ search, priority }), [priority, search]);
  const query = useProjectTasksQuery(projectId, workspace._id, filters);
  const moveMutation = useMoveTaskMutation(projectId, workspace._id);
  const deleteMutation = useDeleteTaskMutation(projectId, workspace._id);
  const tasks = query.data?.tasks ?? [];
  const canManage = canManageTasks(role);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const persistMove = (task: Task, status: TaskStatus, previous: Task | null, next: Task | null) => {
    const order = previous && next ? previous.order + (next.order - previous.order) / 2 : previous ? previous.order + 1024 : next ? next.order / 2 : 1024;
    if (task.status === status && task.order === order) return;
    moveMutation.mutate({ taskId: task._id, input: { status, version: task.__v, previousTaskId: previous?._id ?? null, nextTaskId: next?._id ?? null }, optimistic: { status, order } }, {
      onError: (error) => toast.error(getApiErrorMessage(error, "Could not move the task. Its previous position was restored.")),
    });
  };
  const moveByButton = (task: Task, direction: -1 | 1) => {
    const status = TASK_STATUSES[TASK_STATUSES.indexOf(task.status) + direction];
    if (!status) return;
    const target = ordered(tasks.filter((item) => item.status === status && item._id !== task._id));
    persistMove(task, status, target.at(-1) ?? null, null);
  };
  const handleDragStart = ({ active }: DragStartEvent) => setActiveTask(tasks.find((task) => task._id === active.id) ?? null);
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveTask(null);
    if (!over || moveMutation.isPending) return;
    const task = tasks.find((item) => item._id === active.id);
    if (!task) return;
    const overTask = tasks.find((item) => item._id === over.id);
    const status = overTask?.status ?? (String(over.id).startsWith("column:") ? String(over.id).slice(7) as TaskStatus : task.status);
    const target = ordered(tasks.filter((item) => item.status === status && item._id !== task._id));
    let index = overTask ? target.findIndex((item) => item._id === overTask._id) : target.length;
    if (overTask && task.status === status) {
      const original = ordered(tasks.filter((item) => item.status === status));
      if (original.findIndex((item) => item._id === task._id) < original.findIndex((item) => item._id === overTask._id)) index += 1;
    }
    const previous = index > 0 ? target[index - 1] : null;
    const next = index < target.length ? target[index] : null;
    persistMove(task, status, previous, next);
  };

  if (query.isLoading) return <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">{TASK_STATUSES.map((status) => <Skeleton key={status} className="h-72" />)}</div>;
  return <section className="min-w-0 space-y-4" aria-labelledby="kanban-heading">
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><h2 id="kanban-heading" className="text-xl font-semibold">Project board</h2><p className="mt-1 text-sm text-muted-foreground">Drag tasks between stages, or use the move buttons as a keyboard-friendly fallback.</p></div>{canManage && <Button onClick={() => setCreateStatus("todo")}><Plus className="size-4" />New task</Button>}</div>
    <div className="flex flex-col gap-3 sm:flex-row"><Input className="sm:max-w-sm" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks" aria-label="Search tasks" /><select className="h-9 rounded-md border bg-background px-3 text-sm sm:w-44" value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority | "all")} aria-label="Filter by priority"><option value="all">All priorities</option>{Object.entries(TASK_PRIORITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
    {query.isError ? <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Tasks are temporarily unavailable. <button className="font-medium text-blue-700 hover:underline" onClick={() => void query.refetch()}>Try again</button></div> : <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragCancel={() => setActiveTask(null)} onDragEnd={handleDragEnd}><div className="grid min-w-0 auto-cols-[minmax(17rem,1fr)] grid-flow-col items-start gap-4 overflow-x-auto pb-3 xl:grid-flow-row xl:grid-cols-4 xl:overflow-visible">{TASK_STATUSES.map((status) => { const columnTasks = ordered(tasks.filter((task) => task.status === status)); return <KanbanColumn key={status} status={status} tasks={columnTasks} canManage={canManage} onAdd={() => setCreateStatus(status)}>{columnTasks.map((task) => <div className="group" key={task._id}><SortableTaskCard task={task} status={status} role={role} userId={userId} canManage={canManage} moving={moveMutation.isPending} onEdit={() => setEditingTask(task)} onDelete={() => deleteMutation.mutate(task._id, { onError: (error) => toast.error(getApiErrorMessage(error, "Could not delete the task.")) })} onMove={(direction) => moveByButton(task, direction)} /></div>)}</KanbanColumn>; })}</div><DragOverlay dropAnimation={{ duration: 160, easing: "ease-out" }}>{activeTask ? <TaskCard task={activeTask} status={activeTask.status} role={role} userId={userId} canManage={false} moving={false} overlay /> : null}</DragOverlay></DndContext>}
    {createStatus && <TaskDialog projectId={projectId} workspace={workspace} initialStatus={createStatus} open onOpenChange={(open) => { if (!open) setCreateStatus(null); }} />}
    {editingTask && <TaskDialog projectId={projectId} workspace={workspace} task={editingTask} open onOpenChange={(open) => { if (!open) setEditingTask(null); }} />}
  </section>;
}
