import type { ReactNode } from "react";
import { ArrowLeft, CheckCircle2, FolderKanban, Users, Workflow } from "lucide-react";
import { Link } from "react-router";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[minmax(24rem,0.9fr)_minmax(32rem,1.1fr)]">
      <section className="relative hidden overflow-hidden bg-slate-950 px-10 py-12 text-white lg:flex lg:flex-col xl:px-16">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(37,99,235,0.3),transparent_42%)]" />
        <Link to="/" className="relative inline-flex items-center gap-2.5 text-lg font-semibold" aria-label="FlowDesk home">
          <span className="flex size-10 items-center justify-center rounded-xl bg-blue-600 shadow-lg shadow-blue-950/30">
            <Workflow className="size-5" aria-hidden="true" />
          </span>
          FlowDesk
        </Link>

        <div className="relative my-auto max-w-xl py-14">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-blue-300">One dependable workspace</p>
          <h1 className="mt-4 text-4xl font-bold tracking-[-0.035em] xl:text-5xl">
            Clear priorities.<br />Calm collaboration.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-slate-300">
            Bring workspaces, projects, and your team together so everyone knows what matters next.
          </p>

          <div className="mt-10 rounded-2xl border border-white/10 bg-white/[0.06] p-5 shadow-2xl shadow-black/20">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div><p className="text-xs text-slate-400">Product workspace</p><p className="mt-1 font-medium">Launch planning</p></div>
              <div className="flex -space-x-2">{["AM", "JS", "RK"].map((item) => <span key={item} className="flex size-8 items-center justify-center rounded-full border-2 border-slate-900 bg-blue-100 text-[10px] font-semibold text-blue-700">{item}</span>)}</div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-white/[0.06] p-4"><FolderKanban className="size-5 text-blue-300" /><p className="mt-3 text-sm font-medium">Projects in context</p><p className="mt-1 text-xs text-slate-400">Status, deadlines, and ownership together.</p></div>
              <div className="rounded-xl bg-white/[0.06] p-4"><Users className="size-5 text-blue-300" /><p className="mt-3 text-sm font-medium">Roles that fit</p><p className="mt-1 text-xs text-slate-400">Collaborate with dependable permissions.</p></div>
            </div>
          </div>
        </div>

        <p className="relative flex items-center gap-2 text-sm text-slate-400"><CheckCircle2 className="size-4 text-blue-300" />Secure workspace-scoped collaboration</p>
      </section>

      <section className="flex min-h-screen min-w-0 flex-col bg-muted/20">
        <header className="flex h-18 items-center justify-between px-5 sm:px-8 lg:px-10">
          <Link to="/" className="inline-flex items-center gap-2 font-semibold lg:hidden" aria-label="FlowDesk home">
            <span className="flex size-9 items-center justify-center rounded-xl bg-blue-600 text-white"><Workflow className="size-5" aria-hidden="true" /></span>
            FlowDesk
          </Link>
          <Link to="/" className="ml-auto inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4">
            <ArrowLeft className="size-4" aria-hidden="true" />Back to home
          </Link>
        </header>
        <div className="flex flex-1 items-center justify-center px-4 pb-10 pt-4 sm:px-8 lg:px-12">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </section>
    </main>
  );
}
