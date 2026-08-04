import type { ReactNode } from "react";
import { ArrowLeft, Circle, Clock3, Workflow } from "lucide-react";
import { Link } from "react-router";

const previewTasks = [
  { title: "Confirm launch copy", status: "In progress", tone: "bg-blue-500" },
  { title: "Review onboarding flow", status: "Review", tone: "bg-amber-500" },
  { title: "Prepare release notes", status: "To do", tone: "bg-slate-400" },
];

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-svh overflow-x-hidden bg-white lg:grid-cols-[38%_62%]">
      <section className="relative hidden min-h-svh overflow-hidden border-r border-slate-200 bg-slate-50 px-8 py-8 lg:flex lg:flex-col xl:px-12">
        <div className="absolute inset-x-0 top-0 h-64 bg-[radial-gradient(circle_at_top_left,rgba(37,99,235,0.14),transparent_68%)]" aria-hidden="true" />
        <Link to="/" className="relative inline-flex w-fit items-center gap-2.5 text-base font-semibold text-slate-950" aria-label="FlowDesk home">
          <span className="flex size-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Workflow className="size-5" aria-hidden="true" />
          </span>
          FlowDesk
        </Link>

        <div className="relative my-auto w-full max-w-lg py-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">Work stays connected</p>
          <h1 className="mt-3 max-w-md text-3xl font-semibold tracking-[-0.035em] text-slate-950 xl:text-[2.15rem]">
            Plan projects and move work forward together.
          </h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-slate-600">
            Keep each task, owner, and next step visible in one focused workspace.
          </p>

          <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_18px_50px_-32px_rgba(15,23,42,0.45)]">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">Product workspace</p>
                <p className="truncate text-sm font-semibold text-slate-900">Website launch</p>
              </div>
              <div className="flex -space-x-2" aria-label="Three project members">
                {["AM", "JS", "RK"].map((initials, index) => (
                  <span key={initials} className={`flex size-7 items-center justify-center rounded-full border-2 border-white text-[9px] font-semibold ${index === 1 ? "bg-indigo-100 text-indigo-700" : index === 2 ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"}`}>
                    {initials}
                  </span>
                ))}
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-700">Launch checklist</p>
                <span className="inline-flex items-center gap-1 text-[10px] text-slate-500"><Clock3 className="size-3" />This week</span>
              </div>
              <div className="space-y-2">
                {previewTasks.map((task) => (
                  <div key={task.title} className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                    <Circle className={`size-2.5 shrink-0 fill-current ${task.tone} text-transparent`} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-800">{task.title}</span>
                    <span className="shrink-0 text-[10px] text-slate-500">{task.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <p className="relative text-xs text-slate-500">Workspace-scoped roles keep collaboration clear.</p>
      </section>

      <section className="flex min-h-svh min-w-0 flex-col bg-white">
        <header className="flex h-16 shrink-0 items-center px-5 sm:px-8 lg:px-10 xl:px-14">
          <Link to="/" className="inline-flex items-center gap-2 font-semibold text-slate-950 lg:hidden" aria-label="FlowDesk home">
            <span className="flex size-9 items-center justify-center rounded-xl bg-blue-600 text-white"><Workflow className="size-5" aria-hidden="true" /></span>
            FlowDesk
          </Link>
          <Link to="/" className="ml-auto inline-flex items-center gap-2 rounded-md text-sm font-medium text-slate-500 transition-colors hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-4">
            <ArrowLeft className="size-4" aria-hidden="true" />Back to home
          </Link>
        </header>
        <div className="flex flex-1 items-center justify-center px-5 pb-8 pt-2 sm:px-8 lg:px-12 xl:px-14">
          <div className="w-full max-w-[460px] rounded-2xl border border-slate-200/90 bg-white px-5 py-6 shadow-[0_16px_45px_-38px_rgba(15,23,42,0.55)] sm:px-8 sm:py-8">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.14em] text-blue-700">FlowDesk account</p>
            {children}
          </div>
        </div>
      </section>
    </main>
  );
}
