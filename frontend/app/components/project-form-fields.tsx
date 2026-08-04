import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ProjectFormSchema } from "@/lib/schema";
import { PROJECT_STATUS_LABELS } from "@/lib/project-utils";

export type ProjectFormData = z.infer<typeof ProjectFormSchema>;
export const defaultProjectFormValues: ProjectFormData = { name: "", description: "", status: "active", deadline: "", color: "#2563EB" };

export function ProjectFormFields({ form }: { form: UseFormReturn<ProjectFormData> }) {
  return <>
    <FormField control={form.control} name="name" render={({ field }) => <FormItem><FormLabel>Project name</FormLabel><FormControl><Input placeholder="Website launch" autoComplete="off" {...field} /></FormControl><FormMessage /></FormItem>} />
    <FormField control={form.control} name="description" render={({ field }) => <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea className="min-h-24 resize-none" placeholder="What outcome will this project deliver?" {...field} /></FormControl><div className="text-right text-xs text-muted-foreground">{field.value.length}/1000</div><FormMessage /></FormItem>} />
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField control={form.control} name="status" render={({ field }) => <FormItem><FormLabel>Status</FormLabel><FormControl><select className="h-9 w-full rounded-md border bg-transparent px-3 text-sm" {...field}>{Object.entries(PROJECT_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></FormControl><FormMessage /></FormItem>} />
      <FormField control={form.control} name="deadline" render={({ field }) => <FormItem><FormLabel>Deadline</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>} />
    </div>
    <FormField control={form.control} name="color" render={({ field }) => <FormItem><FormLabel>Color</FormLabel><div className="flex items-center gap-2"><input type="color" value={field.value} onChange={(event) => field.onChange(event.target.value)} className="size-10 rounded border bg-background p-1" aria-label="Choose project color" /><FormControl><Input {...field} /></FormControl></div><FormMessage /></FormItem>} />
  </>;
}
