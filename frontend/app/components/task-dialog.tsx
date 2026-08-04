import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { defaultTaskFormValues, TaskFormFields, type TaskFormData } from "@/components/task-form-fields";
import { useCreateTaskMutation, useUpdateTaskMutation } from "@/hooks/use-tasks";
import { getApiErrorMessage } from "@/lib/fetch-util";
import { TaskFormSchema } from "@/lib/schema";
import { taskDueDateInput, taskDueDateIso } from "@/lib/task-utils";
import { getUserId } from "@/lib/workspace-utils";
import type { Task, TaskStatus, Workspace } from "@/types";

const valuesForTask = (task?: Task, status: TaskStatus = "todo"): TaskFormData => task ? {
  title: task.title, description: task.description, status: task.status, priority: task.priority,
  assignees: task.assignees.map(getUserId), dueDate: taskDueDateInput(task.dueDate), labels: task.labels.join(", "),
} : { ...defaultTaskFormValues, status };
const inputFor = (values: TaskFormData) => ({ ...values, dueDate: taskDueDateIso(values.dueDate), labels: [...new Set(values.labels.split(",").map((label) => label.trim().toLowerCase()).filter(Boolean))] });

export function TaskDialog({ projectId, workspace, task, initialStatus = "todo", open, onOpenChange }: { projectId: string; workspace: Workspace; task?: Task; initialStatus?: TaskStatus; open: boolean; onOpenChange: (open: boolean) => void }) {
  const createMutation = useCreateTaskMutation(projectId, workspace._id);
  const updateMutation = useUpdateTaskMutation(task?._id ?? "", projectId, workspace._id);
  const mutation = task ? updateMutation : createMutation;
  const form = useForm<TaskFormData>({ resolver: zodResolver(TaskFormSchema), defaultValues: valuesForTask(task, initialStatus) });
  useEffect(() => { if (open) form.reset(valuesForTask(task, initialStatus)); }, [form, initialStatus, open, task]);
  const close = (next: boolean) => { if (mutation.isPending) return; onOpenChange(next); };
  const submit = (values: TaskFormData) => mutation.mutate(inputFor(values), { onSuccess: () => { toast.success(task ? "Task updated." : "Task created."); onOpenChange(false); }, onError: (error) => toast.error(getApiErrorMessage(error, task ? "Could not update the task." : "Could not create the task.")) });
  return <Dialog open={open} onOpenChange={close}><DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>{task ? "Edit task" : "Create a task"}</DialogTitle><DialogDescription>{task ? "Keep the task details clear and current." : "Add a focused unit of work to this project."}</DialogDescription></DialogHeader><Form {...form}><form className="space-y-4" onSubmit={form.handleSubmit(submit)}><TaskFormFields form={form} members={workspace.members} /><DialogFooter><Button type="button" variant="outline" onClick={() => close(false)}>Cancel</Button><Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving..." : task ? "Save changes" : "Create task"}</Button></DialogFooter></form></Form></DialogContent></Dialog>;
}
