import { redirect } from "next/navigation";
import { CheckCircle2, FileText, Send } from "lucide-react";
import { getServerSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const userId = session.user.id;
  const [draftCount, publishedCount, acceptedCount, recentProposals] =
    await Promise.all([
      prisma.proposal.count({ where: { userId, status: "DRAFT" } }),
      prisma.proposal.count({ where: { userId, status: "PUBLISHED" } }),
      prisma.proposal.count({ where: { userId, status: "ACCEPTED" } }),
      prisma.proposal.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: {
          id: true,
          title: true,
          clientName: true,
          status: true,
          updatedAt: true,
        },
      }),
    ]);

  const metrics = [
    { label: "Draft proposals", value: draftCount, icon: FileText },
    { label: "Published", value: publishedCount, icon: Send },
    { label: "Accepted", value: acceptedCount, icon: CheckCircle2 },
  ];

  return (
    <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
      <div className="mb-8">
        <p className="text-sm font-medium text-emerald-700">Workspace overview</p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-[1.8rem]">
          Your proposals, at a glance
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Keep track of your drafts and shared proposals.
        </p>
      </div>

      <section
        aria-label="Proposal metrics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        {metrics.map((metric) => (
          <article
            className="flex items-center gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
            key={metric.label}
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
              <metric.icon aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-sm text-slate-600">{metric.label}</p>
              <p className="mt-1 text-2xl font-semibold leading-none tracking-tight text-slate-950">
                {metric.value}
              </p>
            </div>
          </article>
        ))}
      </section>

      <section className="mt-8 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <h2 className="text-sm font-semibold text-slate-950">Recent proposals</h2>
          <p className="mt-1 text-xs text-slate-500">
            Your latest proposal updates.
          </p>
        </div>
        {recentProposals.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-12 text-center sm:py-14">
            <span className="grid size-11 place-items-center rounded-lg bg-slate-100 text-slate-500">
              <FileText aria-hidden="true" className="size-5" />
            </span>
            <h3 className="mt-4 text-sm font-semibold text-slate-900">
              No proposals yet
            </h3>
            <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">
              Your proposal workspace is ready. Proposals will appear here as
              you create them.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentProposals.map((proposal) => (
              <li
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                key={proposal.id}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {proposal.title}
                  </p>
                  {proposal.clientName && (
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {proposal.clientName}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      proposal.status === "PUBLISHED" ||
                      proposal.status === "ACCEPTED"
                        ? "bg-emerald-50 text-emerald-800"
                        : proposal.status === "EXPIRED"
                          ? "bg-amber-50 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {proposal.status.toLowerCase()}
                  </span>
                  <time
                    className="text-xs text-slate-500"
                    dateTime={proposal.updatedAt.toISOString()}
                  >
                    {proposal.updatedAt.toLocaleDateString("en", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </time>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
