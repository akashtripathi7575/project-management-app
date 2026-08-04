import type { Route } from "../../+types/root";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  CheckCircle2,
  FolderKanban,
  ShieldCheck,
  Users,
  Workflow,
} from "lucide-react";
import { Link } from "react-router";

export function meta(args: Route.MetaArgs) {
  return [
    { title: "FlowDesk | Organize work. Move forward." },
    {
      name: "description",
      content: "Plan projects, coordinate your team, and keep work moving with FlowDesk.",
    },
  ];
}

export default function Homepage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.15),transparent_42%)]" />

      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link
          to="/"
          className="flex items-center gap-2 font-semibold tracking-tight"
          aria-label="FlowDesk home"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Workflow className="size-5" aria-hidden="true" />
          </span>
          <span className="text-xl">FlowDesk</span>
        </Link>
        <Button asChild variant="ghost" size="sm">
          <Link to="/sign-in">Log in</Link>
        </Button>
      </header>

      <section className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
        <div className="max-w-2xl">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-sm font-medium text-blue-700 shadow-sm">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            One clear place for your team&apos;s work
          </p>
          <h1 className="text-balance text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Organize the work. Keep everyone moving.
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
            FlowDesk brings workspaces, projects, and team collaboration together
            so your next priority is always clear.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="gap-2 bg-blue-600 hover:bg-blue-700">
              <Link to="/sign-up">
                Get started
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/sign-in">I already have an account</Link>
            </Button>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
          <div className="absolute -inset-8 -z-10 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="rounded-3xl border bg-card p-5 shadow-2xl shadow-blue-950/10 sm:p-7">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Product workspace</p>
                <p className="font-semibold">Launch planning</p>
              </div>
              <div className="flex -space-x-2">
                {["AM", "JS", "RK"].map((initials, index) => (
                  <span
                    key={initials}
                    className="flex size-8 items-center justify-center rounded-full border-2 border-card bg-blue-100 text-[10px] font-semibold text-blue-700"
                    style={{ zIndex: 3 - index }}
                  >
                    {initials}
                  </span>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              {[
                ["Finalize launch checklist", "In progress"],
                ["Review customer feedback", "Ready"],
                ["Publish release notes", "Planned"],
              ].map(([task, status], index) => (
                <div key={task} className="rounded-xl border bg-background p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium">{task}</p>
                    <span className="shrink-0 rounded-full bg-blue-50 px-2 py-1 text-[10px] font-medium text-blue-700">
                      {status}
                    </span>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${72 - index * 19}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="landing-reveal border-y bg-muted/30 py-20" aria-labelledby="features-heading">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">Built for clarity</p>
            <h2 id="features-heading" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Your team&apos;s work, without the busywork.
            </h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              [FolderKanban, "Projects with context", "Keep status, ownership, deadlines, and decisions together in one focused view."],
              [Users, "Shared workspaces", "Organize teams around the work they share, with roles that match how people contribute."],
              [ShieldCheck, "Permissions that hold", "Backend-enforced access keeps every workspace and project scoped to the right people."],
            ].map(([Icon, title, description]) => (
              <article key={title as string} className="landing-card rounded-2xl border bg-card p-6 shadow-sm">
                <span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 font-semibold">{title as string}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{description as string}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-reveal py-20" aria-labelledby="how-heading">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-blue-600">How it works</p>
            <h2 id="how-heading" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">From idea to forward motion.</h2>
          </div>
          <ol className="mt-12 grid gap-8 md:grid-cols-3">
            {[
              ["01", "Create a workspace", "Give a team or initiative a clear home."],
              ["02", "Plan projects", "Capture outcomes, status, and deadlines."],
              ["03", "Move together", "Keep collaborators aligned as priorities change."],
            ].map(([number, title, description]) => (
              <li key={number} className="relative rounded-2xl border p-6">
                <span className="text-sm font-bold text-blue-600">{number}</span>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="landing-reveal px-5 pb-20 sm:px-8">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-slate-950 px-6 py-12 text-center text-white shadow-xl sm:px-12">
          <h2 className="text-3xl font-bold tracking-tight">Ready to make the next priority clear?</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">Start a FlowDesk workspace and give your team one dependable place to plan and deliver.</p>
          <Button asChild size="lg" className="mt-7 gap-2 bg-blue-600 hover:bg-blue-500">
            <Link to="/sign-up">Create your account <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </Button>
        </div>
      </section>

      <footer className="border-t py-7 text-center text-sm text-muted-foreground">
        FlowDesk — organize work and keep moving.
      </footer>
    </main>
  );
}
