import { PUBLIC_APP_CONFIG } from "@fullstack-saas-lab/config";
import { createSuccessResponse } from "@fullstack-saas-lab/shared";
import { Button } from "@fullstack-saas-lab/ui";

export default function Home() {
  const workspaceStatus = createSuccessResponse(
    "Workspace packages are connected",
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-16 text-slate-100">
      <section className="w-full max-w-3xl rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl shadow-cyan-950/30 sm:p-12">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.25em] text-cyan-400">
          Turborepo baseline
        </p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
          {PUBLIC_APP_CONFIG.name}
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
          Next.js、NestJS
          与三个独立构建的共享包已经形成清晰、可缓存的工作区依赖图。
        </p>

        <dl className="mt-10 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-800/70 p-5">
            <dt className="text-sm text-slate-400">默认分页大小</dt>
            <dd className="mt-2 text-2xl font-semibold">
              {PUBLIC_APP_CONFIG.defaultPageSize}
            </dd>
          </div>
          <div className="rounded-2xl bg-slate-800/70 p-5">
            <dt className="text-sm text-slate-400">支持语言</dt>
            <dd className="mt-2 text-2xl font-semibold">
              {PUBLIC_APP_CONFIG.supportedLocales.join(" · ")}
            </dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-emerald-200">{workspaceStatus.data}</p>
          <Button className="rounded-xl bg-cyan-400 px-5 py-3 font-semibold text-slate-950 transition hover:bg-cyan-300">
            Shared UI Button
          </Button>
        </div>
      </section>
    </main>
  );
}
