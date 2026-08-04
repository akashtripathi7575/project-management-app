import { useState } from "react";
import { MailPlus, RefreshCw, ShieldCheck, Trash2, UserRoundX, Users } from "lucide-react";
import { toast } from "sonner";
import { InviteMemberDialog } from "@/components/invite-member-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useRemoveWorkspaceMemberMutation,
  useRevokeWorkspaceInvitationMutation,
  useUpdateWorkspaceMemberRoleMutation,
  useWorkspaceInvitationsQuery,
} from "@/hooks/use-workspace-collaboration";
import { useWorkspaceMembersQuery } from "@/hooks/use-workspaces";
import { getApiErrorMessage } from "@/lib/fetch-util";
import {
  canInviteWorkspaceMembers,
  canManageWorkspaceMember,
  capitalizeRole,
  formatWorkspaceDate,
  getAssignableWorkspaceRoles,
  getUserId,
  getWorkspaceRole,
  isPopulatedUser,
} from "@/lib/workspace-utils";
import { useAuth } from "@/provider/auth-context";
import { useWorkspace } from "@/provider/workspace-context";
import type { WorkspaceMember, WorkspaceRole } from "@/types";

export default function MembersPage() {
  const { user } = useAuth();
  const { selectedWorkspace, isLoading: workspaceLoading } = useWorkspace();
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const workspaceId = selectedWorkspace?._id;
  const currentRole = selectedWorkspace
    ? getWorkspaceRole(selectedWorkspace, user?.id ?? user?._id)
    : null;
  const canInvite = canInviteWorkspaceMembers(currentRole);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);
  const invitationsQuery = useWorkspaceInvitationsQuery(workspaceId, canInvite);
  const updateRoleMutation = useUpdateWorkspaceMemberRoleMutation(workspaceId ?? "");
  const removeMemberMutation = useRemoveWorkspaceMemberMutation(workspaceId ?? "");
  const revokeInvitationMutation = useRevokeWorkspaceInvitationMutation(
    workspaceId ?? "",
  );

  if (workspaceLoading) {
    return <MembersPageSkeleton />;
  }

  if (!selectedWorkspace || !workspaceId || !currentRole) {
    return (
      <Card className="mx-auto max-w-xl py-12 text-center">
        <CardContent className="space-y-3">
          <Users className="mx-auto size-10 text-muted-foreground" />
          <h1 className="text-xl font-semibold">Select a workspace</h1>
          <p className="text-sm text-muted-foreground">
            Create or select a workspace to view its members.
          </p>
        </CardContent>
      </Card>
    );
  }

  const handleRoleChange = (memberId: string, role: Exclude<WorkspaceRole, "owner">) => {
    updateRoleMutation.mutate(
      { memberId, input: { role } },
      {
        onSuccess: () => toast.success("Member role updated."),
        onError: (error) =>
          toast.error(getApiErrorMessage(error, "Could not update member role.")),
      },
    );
  };

  const handleRemoveMember = (memberId: string) => {
    removeMemberMutation.mutate(memberId, {
      onSuccess: () => toast.success("Member removed from the workspace."),
      onError: (error) =>
        toast.error(getApiErrorMessage(error, "Could not remove member.")),
    });
  };

  const handleRevokeInvitation = (invitationId: string) => {
    revokeInvitationMutation.mutate(invitationId, {
      onSuccess: () => toast.success("Invitation revoked."),
      onError: (error) =>
        toast.error(getApiErrorMessage(error, "Could not revoke invitation.")),
    });
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Members</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage access to {selectedWorkspace.name}.
          </p>
        </div>
        {canInvite && (
          <Button onClick={() => setInviteDialogOpen(true)}>
            <MailPlus className="size-4" />
            Invite member
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-5" />
            Workspace members
          </CardTitle>
          <CardDescription>
            Your role is {capitalizeRole(currentRole)}. The workspace owner is
            protected from role changes and removal.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {membersQuery.isLoading && <MemberListSkeleton />}
          {membersQuery.isError && (
            <ErrorState
              message="Could not load workspace members."
              onRetry={() => void membersQuery.refetch()}
            />
          )}
          {membersQuery.data && (
            <div className="divide-y">
              {membersQuery.data.members.map((member) => (
                <MemberRow
                  key={getUserId(member.user)}
                  member={member}
                  currentRole={currentRole}
                  rolePending={
                    updateRoleMutation.isPending &&
                    updateRoleMutation.variables?.memberId === getUserId(member.user)
                  }
                  removePending={
                    removeMemberMutation.isPending &&
                    removeMemberMutation.variables === getUserId(member.user)
                  }
                  onRoleChange={handleRoleChange}
                  onRemove={handleRemoveMember}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {canInvite && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MailPlus className="size-5" />
              Pending invitations
            </CardTitle>
            <CardDescription>
              Invitations expire seven days after creation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {invitationsQuery.isLoading && <MemberListSkeleton rows={2} />}
            {invitationsQuery.isError && (
              <ErrorState
                message="Could not load pending invitations."
                onRetry={() => void invitationsQuery.refetch()}
              />
            )}
            {invitationsQuery.data?.invitations.length === 0 && (
              <div className="rounded-lg border border-dashed py-10 text-center">
                <p className="text-sm font-medium">No pending invitations</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  New invitations will appear here until accepted or revoked.
                </p>
              </div>
            )}
            {invitationsQuery.data && invitationsQuery.data.invitations.length > 0 && (
              <div className="divide-y">
                {invitationsQuery.data.invitations.map((invitation) => {
                  const canRevoke =
                    currentRole === "owner" || invitation.role !== "admin";
                  return (
                    <div
                      key={invitation._id}
                      className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <Avatar>
                          <AvatarFallback>
                            {invitation.email.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{invitation.email}</p>
                          <p className="text-xs text-muted-foreground">
                            {capitalizeRole(invitation.role)} · Expires {formatWorkspaceDate(invitation.expiresAt)}
                          </p>
                        </div>
                      </div>
                      {canRevoke && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="self-start text-destructive hover:text-destructive sm:self-auto"
                          disabled={
                            revokeInvitationMutation.isPending &&
                            revokeInvitationMutation.variables === invitation._id
                          }
                          onClick={() => handleRevokeInvitation(invitation._id)}
                        >
                          <Trash2 className="size-4" />
                          Revoke
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {canInvite && (
        <InviteMemberDialog
          open={inviteDialogOpen}
          onOpenChange={setInviteDialogOpen}
          workspaceId={workspaceId}
          currentRole={currentRole}
        />
      )}
    </div>
  );
}

function MemberRow({
  member,
  currentRole,
  rolePending,
  removePending,
  onRoleChange,
  onRemove,
}: {
  member: WorkspaceMember;
  currentRole: WorkspaceRole;
  rolePending: boolean;
  removePending: boolean;
  onRoleChange: (memberId: string, role: Exclude<WorkspaceRole, "owner">) => void;
  onRemove: (memberId: string) => void;
}) {
  const memberId = getUserId(member.user);
  const memberName = isPopulatedUser(member.user)
    ? member.user.name
    : "Workspace member";
  const canManage = canManageWorkspaceMember(currentRole, member.role);
  const roleOptions = getAssignableWorkspaceRoles(currentRole);

  return (
    <div className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar>
          {isPopulatedUser(member.user) && (
            <AvatarImage src={member.user.profilePicture} alt={memberName} />
          )}
          <AvatarFallback>{memberName.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium">{memberName}</p>
            {member.role === "owner" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                <ShieldCheck className="size-3" /> Owner
              </span>
            )}
          </div>
          {isPopulatedUser(member.user) && (
            <p className="truncate text-xs text-muted-foreground">{member.user.email}</p>
          )}
          <p className="text-xs text-muted-foreground">
            Joined {formatWorkspaceDate(member.joinedAt)}
          </p>
        </div>
      </div>

      {canManage ? (
        <div className="flex items-center gap-2">
          <select
            value={member.role}
            disabled={rolePending || removePending}
            onChange={(event) =>
              onRoleChange(
                memberId,
                event.target.value as Exclude<WorkspaceRole, "owner">,
              )
            }
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Role for ${memberName}`}
          >
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                {capitalizeRole(role)}
              </option>
            ))}
          </select>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                disabled={rolePending || removePending}
                aria-label={`Remove ${memberName}`}
              >
                <UserRoundX className="size-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove {memberName}?</AlertDialogTitle>
                <AlertDialogDescription>
                  They will immediately lose access to this workspace. They can
                  be invited again later.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => onRemove(memberId)}>
                  Remove member
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      ) : (
        <p className="text-sm font-medium">{capitalizeRole(member.role)}</p>
      )}
    </div>
  );
}

function MembersPageSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-72 w-full" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}

function MemberListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-16 w-full" />
      ))}
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 py-8 text-center">
      <p className="text-sm text-destructive">{message}</p>
      <Button type="button" size="sm" variant="outline" onClick={onRetry}>
        <RefreshCw className="size-4" />
        Try again
      </Button>
    </div>
  );
}
