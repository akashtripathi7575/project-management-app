import type { Route } from "../../+types/root";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle2, Workflow } from "lucide-react";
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
    </main>
  );
}
