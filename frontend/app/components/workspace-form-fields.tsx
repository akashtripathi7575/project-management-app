import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { WorkspaceFormSchema } from "@/lib/schema";
import { cn } from "@/lib/utils";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export type WorkspaceFormData = z.infer<typeof WorkspaceFormSchema>;

const colorPresets = [
  "#2563EB",
  "#7C3AED",
  "#DB2777",
  "#DC2626",
  "#EA580C",
  "#16A34A",
  "#0891B2",
  "#475569",
];

export const defaultWorkspaceFormValues: WorkspaceFormData = {
  name: "",
  description: "",
  color: "#2563EB",
};

export function WorkspaceFormFields({
  form,
}: {
  form: UseFormReturn<WorkspaceFormData>;
}) {
  return (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Workspace name</FormLabel>
            <FormControl>
              <Input placeholder="Product Engineering" autoComplete="off" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Description</FormLabel>
            <FormControl>
              <Textarea
                placeholder="What will your team organize here?"
                className="min-h-24 resize-none"
                {...field}
              />
            </FormControl>
            <div className="flex justify-end text-xs text-muted-foreground">
              {field.value.length}/500
            </div>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="color"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Color</FormLabel>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Color presets">
              {colorPresets.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={cn(
                    "size-8 rounded-full border-2 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                    field.value.toLowerCase() === color.toLowerCase()
                      ? "border-foreground"
                      : "border-transparent",
                  )}
                  style={{ backgroundColor: color }}
                  onClick={() => field.onChange(color)}
                  aria-label={`Use color ${color}`}
                  aria-pressed={field.value.toLowerCase() === color.toLowerCase()}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={field.value}
                onChange={(event) => field.onChange(event.target.value)}
                className="size-10 cursor-pointer rounded border bg-background p-1"
                aria-label="Choose a custom workspace color"
              />
              <FormControl>
                <Input {...field} aria-label="Workspace color hex value" />
              </FormControl>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}
