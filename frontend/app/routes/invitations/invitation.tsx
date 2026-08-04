import { CalendarClock, CheckCircle2, Mail, ShieldCheck, Workflow, XCircle } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { WorkspaceAvatar } from "@/components/workspace-avatar";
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
  useAcceptWorkspaceInvitationMutation,
  useInvitationPreviewQuery,
} from "@/hooks/use-workspace-collaboration";
import { getApiErrorMessage } from "@/lib/fetch-util";
import {
  capitalizeRole,
  formatWorkspaceDate,
  isPopulatedUser,
} from "@/lib/workspace-utils";
import { useAuth } from "@/provider/auth-context";
import { SELECTED_WORKSPACE_STORAGE_KEY } from "@/provider/workspace-context";

export default function InvitationPage() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading: authLoading, logout } = useAuth();
  const invitationQuery = useInvitationPreviewQuery(token);
  const acceptMutation = useAcceptWorkspaceInvitationMutation(token);
  const invitation = invitationQuery.data?.invitation;
  const destination = `/invitations/${token}`;

  if (invitationQuery.isLoading || authLoading) {
    return <InvitationPageSkeleton />;
  }

  if (invitationQuery.isError || !invitation) {
    return (
      <InvitationShell>
        <StateCard
          title="Invitation unavailable"
          description={getApiErrorMessage(
            invitationQuery.error,
            "This invitation link is invalid or no longer exists.",
          )}
          destructive
        />
      </InvitationShell>
    );
  }

  if (invitation.status !== "pending") {
    const statusCopy = {
      accepted: ["Invitation already accepted", "This invitation has already been used."],
      revoked: ["Invitation revoked", "The workspace administrator revoked this invitation."],
      expired: ["Invitation expired", "Ask a workspace administrator to send a new invitation."],
    }[invitation.status];

    return (
      <InvitationShell>
        <StateCard
          title={statusCopy?.[0] ?? "Invitation unavailable"}
          description={statusCopy?.[1] ?? "This invitation cannot be accepted."}
          destructive={invitation.status !== "accepted"}
        />
      </InvitationShell>
    );
  }

  const workspace =
    typeof invitation.workspace === "string" ? null : invitation.workspace;
  const inviter =
    typeof invitation.invitedBy === "string" ? null : invitation.invitedBy;
  const emailMatches =
    user?.email.toLowerCase() === invitation.email.toLowerCase();

  const acceptInvitation = () => {
    acceptMutation.mutate(undefined, {
      onSuccess: (response) => {
        localStorage.setItem(
          SELECTED_WORKSPACE_STORAGE_KEY,
          response.workspace._id,
        );
        toast.success(`You joined ${response.workspace.name}.`);
        navigate("/dashboard/members", { replace: true });
      },
      onError: (error) => {
        toast.error(getApiErrorMessage(error, "Could not accept invitation."));
      },
    });
  };

  return (
    <InvitationShell>
      <Card className="w-full max-w-xl shadow-xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2">
            {workspace ? (
              <WorkspaceAvatar color={workspace.color} name={workspace.name} />
            ) : (
              <span className="flex size-10 items-center justify-center rounded-lg bg-blue-600 text-white">
                <Workflow className="size-5" />
              </span>
            )}
          </div>
          <CardTitle className="text-2xl">
            Join {workspace?.name ?? "this workspace"}
          </CardTitle>
          <CardDescription>
            {inviter?.name ?? "A workspace administrator"} invited you to
            collaborate in FlowDesk.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="divide-y rounded-xl border bg-muted/20 px-4">
            <InvitationDetail icon={Mail} label="Invited email" value={invitation.email} />
            <InvitationDetail
              icon={ShieldCheck}
              label="Workspace role"
              value={capitalizeRole(invitation.role)}
            />
            <InvitationDetail
              icon={CalendarClock}
              label="Expires"
              value={formatWorkspaceDate(invitation.expiresAt)}
            />
          </div>

          {!isAuthenticated ? (
            <div className="space-y-3">
              <p className="text-center text-sm text-muted-foreground">
                Sign in or create an account using {invitation.email} to accept.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Button asChild>
                  <Link to={`/sign-in?redirect=${encodeURIComponent(destination)}`}>
                    Sign in to accept
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to={`/sign-up?redirect=${encodeURIComponent(destination)}`}>
                    Create account
                  </Link>
                </Button>
              </div>
            </div>
          ) : !emailMatches ? (
            <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              <p>
                You are signed in as {user?.email}. Use {invitation.email} to
                accept this invitation.
              </p>
              <Button type="button" variant="outline" size="sm" onClick={logout}>
                Sign out
              </Button>
            </div>
          ) : (
            <Button
              className="w-full"
              size="lg"
              onClick={acceptInvitation}
              disabled={acceptMutation.isPending}
            >
              {acceptMutation.isPending ? "Joining workspace..." : "Accept invitation"}
            </Button>
          )}
        </CardContent>
      </Card>
    </InvitationShell>
  );
}

function InvitationShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col bg-muted/30">
      <header className="flex h-16 items-center border-b bg-background px-5 sm:px-8">
        <Link to="/" className="flex items-center gap-2 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Workflow className="size-5" />
          </span>
          <span className="text-xl">FlowDesk</span>
        </Link>
      </header>
      <div className="flex flex-1 items-center justify-center p-4 sm:p-8">{children}</div>
    </main>
  );
}

function InvitationDetail({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 py-4">
      <Icon className="size-4 text-muted-foreground" />
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="ml-auto max-w-[60%] truncate text-right text-sm font-medium">
        {value}
      </span>
    </div>
  );
}

function StateCard({
  title,
  description,
  destructive = false,
}: {
  title: string;
  description: string;
  destructive?: boolean;
}) {
  const Icon = destructive ? XCircle : CheckCircle2;
  return (
    <Card className="w-full max-w-md text-center shadow-lg">
      <CardContent className="space-y-4 py-10">
        <Icon
          className={`mx-auto size-10 ${destructive ? "text-destructive" : "text-emerald-600"}`}
        />
        <div>
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        </div>
        <Button asChild variant="outline">
          <Link to="/">Return to FlowDesk</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function InvitationPageSkeleton() {
  return (
    <InvitationShell>
      <Card className="w-full max-w-xl">
        <CardHeader className="items-center">
          <Skeleton className="size-10 rounded-lg" />
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    </InvitationShell>
  );
}
