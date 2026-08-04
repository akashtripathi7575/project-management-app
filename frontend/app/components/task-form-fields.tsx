import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TaskFormSchema } from "@/lib/schema";
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from "@/lib/task-utils";
import { getUserId, isPopulatedUser } from "@/lib/workspace-utils";
import type { WorkspaceMember } from "@/types";

export type TaskFormData = z.infer<typeof TaskFormSchema>;
export const defaultTaskFormValues: TaskFormData = { title: "", description: "", status: "todo", priority: "medium", assignees: [], dueDate: "", labels: "" };

export function TaskFormFields({ form, members }: { form: UseFormReturn<TaskFormData>; members: WorkspaceMember[] }) {
  return <>
    <FormField control={form.control} name="title" render={({ field }) => <FormItem><FormLabel>Task title</FormLabel><FormControl><Input className="h-10" placeholder="Prepare launch brief" autoComplete="off" {...field} /></FormControl><FormMessage /></FormItem>} />
    <FormField control={form.control} name="description" render={({ field }) => <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea className="min-h-20 resize-none" placeholder="Add the context needed to complete this task." {...field} /></FormControl><FormMessage /></FormItem>} />
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField control={form.control} name="status" render={({ field }) => <FormItem><FormLabel>Status</FormLabel><FormControl><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...field}>{Object.entries(TASK_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></FormControl><FormMessage /></FormItem>} />
      <FormField control={form.control} name="priority" render={({ field }) => <FormItem><FormLabel>Priority</FormLabel><FormControl><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" {...field}>{Object.entries(TASK_PRIORITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></FormControl><FormMessage /></FormItem>} />
    </div>
    <FormField control={form.control} name="dueDate" render={({ field }) => <FormItem><FormLabel>Due date</FormLabel><FormControl><Input className="h-10" type="date" {...field} onInput={(event) => field.onChange(event.currentTarget.value)} /></FormControl><FormMessage /></FormItem>} />
    <FormField control={form.control} name="assignees" render={({ field }) => <FormItem><FormLabel>Assignees</FormLabel><div className="grid max-h-28 gap-2 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">{members.map((member) => { const memberId = getUserId(member.user); const label = isPopulatedUser(member.user) ? member.user.name : "Workspace member"; return <label key={memberId} className="flex min-w-0 items-center gap-2 text-sm"><input type="checkbox" className="size-4 rounded border" checked={field.value.includes(memberId)} onChange={(event) => field.onChange(event.target.checked ? [...field.value, memberId] : field.value.filter((id) => id !== memberId))} /><span className="truncate">{label}</span></label>; })}{members.length === 0 && <p className="text-sm text-muted-foreground">No assignable members.</p>}</div><FormMessage /></FormItem>} />
    <FormField control={form.control} name="labels" render={({ field }) => <FormItem><FormLabel>Labels</FormLabel><FormControl><Input className="h-10" placeholder="design, launch, urgent" {...field} /></FormControl><p className="text-xs text-muted-foreground">Separate up to 10 labels with commas.</p><FormMessage /></FormItem>} />
  </>;
}
