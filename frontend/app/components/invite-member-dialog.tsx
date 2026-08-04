import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, MailPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useCreateWorkspaceInvitationMutation } from "@/hooks/use-workspace-collaboration";
import { getApiErrorMessage } from "@/lib/fetch-util";
import { InviteMemberSchema } from "@/lib/schema";
import {
  capitalizeRole,
  getInvitableWorkspaceRoles,
} from "@/lib/workspace-utils";
import type { WorkspaceRole } from "@/types";

type InviteMemberFormData = z.infer<typeof InviteMemberSchema>;

interface InviteMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  currentRole: WorkspaceRole;
}

export function InviteMemberDialog({
  open,
  onOpenChange,
  workspaceId,
  currentRole,
}: InviteMemberDialogProps) {
  const invitationMutation = useCreateWorkspaceInvitationMutation(workspaceId);
  const [invitationUrl, setInvitationUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const roleOptions = useMemo(
    () => getInvitableWorkspaceRoles(currentRole),
    [currentRole],
  );
  const form = useForm<InviteMemberFormData>({
    resolver: zodResolver(InviteMemberSchema),
    defaultValues: {
      email: "",
      role: roleOptions[0] ?? "member",
    },
  });

  useEffect(() => {
    if (open) return;
    form.reset({ email: "", role: roleOptions[0] ?? "member" });
    setInvitationUrl(null);
    setCopied(false);
  }, [form, open, roleOptions]);

  const handleSubmit = (values: InviteMemberFormData) => {
    invitationMutation.mutate(values, {
      onSuccess: (response) => {
        form.reset({ email: "", role: roleOptions[0] ?? "member" });
        setInvitationUrl(response.invitationUrl ?? null);
        toast.success(
          response.emailSent
            ? "Invitation sent successfully."
            : "Invitation created. Email delivery is unavailable.",
        );
        if (!response.invitationUrl) onOpenChange(false);
      },
      onError: (error) => {
        toast.error(getApiErrorMessage(error, "Could not create invitation."));
      },
    });
  };

  const copyInvitationUrl = async () => {
    if (!invitationUrl) return;
    await navigator.clipboard.writeText(invitationUrl);
    setCopied(true);
    toast.success("Invitation link copied.");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MailPlus className="size-5" />
            Invite a workspace member
          </DialogTitle>
          <DialogDescription>
            They will receive access after accepting the invitation with this
            email address.
          </DialogDescription>
        </DialogHeader>

        {invitationUrl ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
              Email delivery is not available in this environment. Share this
              development link with the invited user.
            </div>
            <div className="flex gap-2">
              <Input
                value={invitationUrl}
                readOnly
                aria-label="Development invitation URL"
              />
              <Button type="button" variant="outline" onClick={copyInvitationUrl}>
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                <span className="sr-only">Copy invitation URL</span>
              </Button>
            </div>
            <DialogFooter>
              <Button type="button" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email address</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="teammate@example.com"
                        autoComplete="email"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Workspace role</FormLabel>
                    <FormControl>
                      <select
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                        {...field}
                      >
                        {roleOptions.map((role) => (
                          <option key={role} value={role}>
                            {capitalizeRole(role)}
                          </option>
                        ))}
                      </select>
                    </FormControl>
                    <p className="text-xs text-muted-foreground">
                      Admins manage settings and members. Members collaborate.
                      Viewers have read-only access.
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={invitationMutation.isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={invitationMutation.isPending}>
                  {invitationMutation.isPending ? "Creating invitation..." : "Invite member"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
