import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FileText,
  Layers,
  Plug,
  Plus,
  Send,
} from "lucide-react";
import { ProposalStatusBadge } from "@/components/proposals/status-badge";
import { formatMinorUnits } from "@/lib/format-currency";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/session";

const activityLabels: Record<string, string> = {
  CREATED: "Draft created",
  UPDATED: "Draft updated",
  PUBLISHED: "Proposal published",
  VIEWED: "Viewed by customer",
  ACCEPTED: "Accepted by customer",
};

export default async function DashboardPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const userId = session.user.id;
  const [
    totalCount,
    draftCount,
    publishedCount,
    acceptedCount,
    recentProposals,
    recentActivities,
    acceptedResponses,
  ] = await Promise.all([
    prisma.proposal.count({ where: { userId } }),
    prisma.proposal.count({ where: { userId, status: "DRAFT" } }),
    prisma.proposal.count({ where: { userId, status: "PUBLISHED" } }),
    prisma.proposal.count({ where: { userId, status: "ACCEPTED" } }),
    prisma.proposal.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: {
        id: true,
        title: true,
        clientName: true,
        clientCompany: true,
        currency: true,
        basePrice: true,
        status: true,
        updatedAt: true,
      },
    }),
    prisma.proposalActivity.findMany({
      where: { proposal: { userId } },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        eventType: true,
        createdAt: true,
        proposal: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    }),
    prisma.proposalResponse.findMany({
      where: { proposal: { userId, status: "ACCEPTED" } },
      select: {
        finalPrice: true,
        recurringPrice: true,
        proposal: {
          select: {
            currency: true,
          },
        },
      },
    }),
  ]);

  const acceptedByCurrency = new Map<
    string,
    { oneTimeMinorUnits: number; recurringMinorUnits: number; count: number }
  >();
  for (const item of acceptedResponses) {
    const currency = item.proposal.currency;
    const current = acceptedByCurrency.get(currency) ?? {
      oneTimeMinorUnits: 0,
      recurringMinorUnits: 0,
      count: 0,
    };
    current.oneTimeMinorUnits += item.finalPrice;
    current.recurringMinorUnits += item.recurringPrice;
    current.count += 1;
    acceptedByCurrency.set(currency, current);
  }
  const currencyTotals = Array.from(acceptedByCurrency.entries()).sort((a, b) =>
    a[0].localeCompare(b[0]),
  );

  const metrics = [
    { label: "Total proposals", value: totalCount, icon: Layers },
    { label: "Drafts", value: draftCount, icon: FileText },
    { label: "Awaiting acceptance", value: publishedCount, icon: Send },
    { label: "Accepted", value: acceptedCount, icon: CheckCircle2 },
  ];

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#059669]">Workspace overview</p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.03em] text-[#0F172A] sm:text-[1.8rem]">
            Commercial proposals
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            From conversation to commercial agreement.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950"
            href="/dashboard/integrations"
          >
            <Plug aria-hidden="true" className="size-4" />
            Claude Integration
          </Link>
          <Link
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#059669] px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
            href="/dashboard/proposals/new"
          >
            <Plus aria-hidden="true" className="size-4" />
            New Proposal
          </Link>
        </div>
      </div>

      <section
        aria-label="Proposal metrics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {metrics.map((metric) => (
          <article
            className="flex items-center gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-xs"
            key={metric.label}
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-emerald-50 text-[#059669]">
              <metric.icon aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-sm text-[#64748B]">{metric.label}</p>
              <p className="mt-1 text-2xl font-semibold leading-none tracking-tight text-[#0F172A]">
                {metric.value}
              </p>
            </div>
          </article>
        ))}
      </section>

      {currencyTotals.length > 0 && (
        <section
          aria-label="Accepted value by currency"
          className="mt-6 rounded-lg border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Accepted commercial value by currency
            </h2>
            <p className="text-xs text-[#64748B]">
              Grouped per currency without cross-currency conversion
            </p>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {currencyTotals.map(([currency, totals]) => (
              <div
                className="rounded-md border border-slate-200 bg-slate-50/70 px-4 py-3"
                key={currency}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {currency}
                  </span>
                  <span className="text-xs text-slate-500">
                    {totals.count} {totals.count === 1 ? "deal" : "deals"}
                  </span>
                </div>
                <p className="mt-1.5 text-lg font-semibold text-[#0F172A]">
                  {formatMinorUnits(totals.oneTimeMinorUnits, currency)}
                </p>
                {totals.recurringMinorUnits > 0 && (
                  <p className="mt-0.5 text-xs text-slate-600">
                    + {formatMinorUnits(totals.recurringMinorUnits, currency)} recurring
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Recent proposals
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Latest drafts, published links, and accepted agreements.
              </p>
            </div>
            <Link
              className="inline-flex items-center gap-1 text-xs font-medium text-[#059669] hover:text-emerald-800"
              href="/dashboard/proposals"
            >
              View all
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>

          {recentProposals.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center sm:py-14">
              <span className="grid size-11 place-items-center rounded-lg bg-slate-100 text-slate-500">
                <FileText aria-hidden="true" className="size-5" />
              </span>
              <h3 className="mt-4 text-sm font-semibold text-slate-900">
                No proposals yet
              </h3>
              <p className="mt-1 max-w-sm text-sm leading-6 text-[#64748B]">
                Create a commercial proposal manually or connect Claude to draft
                proposals directly from client conversations.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#059669] px-4 text-sm font-medium text-white hover:bg-emerald-700"
                  href="/dashboard/proposals/new"
                >
                  <Plus aria-hidden="true" className="size-4" />
                  Create proposal
                </Link>
                <Link
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  href="/dashboard/integrations"
                >
                  <Plug aria-hidden="true" className="size-4" />
                  Claude Integration
                </Link>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentProposals.map((proposal) => {
                const clientLabel =
                  proposal.clientCompany || proposal.clientName || "No client set";
                const actionLabel =
                  proposal.status === "DRAFT" ? "Edit draft" : "View details";
                return (
                  <li
                    className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50/60 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                    key={proposal.id}
                  >
                    <div className="min-w-0">
                      <Link
                        className="block truncate text-sm font-medium text-[#0F172A] hover:text-[#059669]"
                        href={`/dashboard/proposals/${proposal.id}`}
                      >
                        {proposal.title}
                      </Link>
                      <p className="mt-1 truncate text-xs text-[#64748B]">
                        {clientLabel} ·{" "}
                        {formatMinorUnits(proposal.basePrice, proposal.currency)} (
                        {proposal.currency})
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <ProposalStatusBadge status={proposal.status} />
                      <time
                        className="text-xs text-[#64748B]"
                        dateTime={proposal.updatedAt.toISOString()}
                      >
                        {proposal.updatedAt.toLocaleDateString("en", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </time>
                      <Link
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-950"
                        href={`/dashboard/proposals/${proposal.id}`}
                      >
                        {actionLabel}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Recent activity
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Proposal lifecycle events across your workspace.
            </p>
          </div>
          {recentActivities.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="grid size-10 place-items-center rounded-lg bg-slate-100 text-slate-500">
                <Activity aria-hidden="true" className="size-4" />
              </span>
              <p className="mt-3 text-sm font-medium text-slate-900">
                No activity yet
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Events appear when proposals are created, updated, published,
                viewed, or accepted.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentActivities.map((item) => (
                <li className="px-5 py-3.5 sm:px-6" key={item.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-900">
                        {activityLabels[item.eventType] ?? item.eventType}
                      </p>
                      <Link
                        className="mt-0.5 block truncate text-xs text-[#64748B] hover:text-[#059669]"
                        href={`/dashboard/proposals/${item.proposal.id}`}
                      >
                        {item.proposal.title}
                      </Link>
                    </div>
                    <time
                      className="shrink-0 text-[11px] text-slate-400"
                      dateTime={item.createdAt.toISOString()}
                    >
                      {item.createdAt.toLocaleDateString("en", {
                        month: "short",
                        day: "numeric",
                      })}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
