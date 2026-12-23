"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Lock,
} from "lucide-react";
import { ProposalStatusBadge } from "@/components/proposals/status-badge";
import { formatMinorUnits } from "@/lib/format-currency";

export type AcceptedSnapshotData = {
  version?: number;
  proposal: {
    title: string;
    clientName: string | null;
    clientEmail: string | null;
    clientCompany: string | null;
    sellerCompany: string | null;
    description: string | null;
    scope: string[];
    milestones: { name: string; description?: string; dueInDays?: number }[];
    estimatedDuration: string | null;
    terms: string | null;
  };
  pricing: {
    currency: string;
    basePriceMinorUnits: number;
    selectedAddOns: {
      id: string;
      name: string;
      description?: string;
      priceMinorUnits: number;
    }[];
    selectedMaintenancePlan: {
      id: string;
      name: string;
      description?: string;
      recurringPriceMinorUnits: number;
      billingPeriod: "MONTHLY" | "YEARLY";
    } | null;
    oneTimeTotalMinorUnits: number;
    recurringTotalMinorUnits: number;
  };
  customer: {
    name: string;
    email: string;
  };
  acceptedAt: string;
};

export type SellerProposalDetail = {
  id: string;
  slug: string;
  status: "PUBLISHED" | "ACCEPTED" | "EXPIRED";
  title: string;
  sellerCompany: string | null;
  clientCompany: string | null;
  clientName: string | null;
  clientEmail: string | null;
  description: string | null;
  currency: string;
  basePriceMinorUnits: number;
  scope: string[];
  addOns: {
    id: string;
    name: string;
    description?: string;
    priceMinorUnits: number;
  }[];
  maintenancePlans: {
    id: string;
    name: string;
    description?: string;
    recurringPriceMinorUnits: number;
    billingPeriod: "MONTHLY" | "YEARLY";
  }[];
  milestones: {
    name: string;
    description?: string;
    dueInDays?: number;
  }[];
  estimatedDuration: string | null;
  terms: string | null;
  expiresAt: string | null;
  publishedAt: string | null;
  publicUrl: string;
  acceptanceSnapshot: AcceptedSnapshotData | null;
  activities: {
    id: string;
    eventType: string;
    createdAt: string;
  }[];
};

const activityLabels: Record<string, string> = {
  CREATED: "Draft created",
  UPDATED: "Draft updated",
  PUBLISHED: "Proposal published",
  VIEWED: "Viewed by customer",
  ACCEPTED: "Accepted by customer",
};

export function ProposalDetails({ proposal }: { proposal: SellerProposalDetail }) {
  const [copied, setCopied] = useState(false);

  const snapshot = proposal.acceptanceSnapshot;
  const displayProposal = snapshot ? snapshot.proposal : proposal;
  const displayCurrency = snapshot
    ? snapshot.pricing.currency
    : proposal.currency;
  const displayBasePrice = snapshot
    ? snapshot.pricing.basePriceMinorUnits
    : proposal.basePriceMinorUnits;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(proposal.publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-10">
      <div className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
            href="/dashboard/proposals"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Back to proposals
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-[#0F172A]">
              {displayProposal.title}
            </h1>
            <ProposalStatusBadge status={proposal.status} />
          </div>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#64748B]">
            <Lock aria-hidden="true" className="size-3.5" />
            {proposal.status === "ACCEPTED"
              ? "Accepted proposals are permanently locked with an immutable commercial snapshot."
              : proposal.status === "EXPIRED"
                ? "This proposal has expired and can no longer be accepted."
                : "Published proposals are immutable in this MVP."}
          </p>
        </div>

        {(proposal.status === "PUBLISHED" || proposal.status === "ACCEPTED") && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => void copyLink()}
              type="button"
            >
              {copied ? (
                <Check aria-hidden="true" className="size-3.5 text-[#059669]" />
              ) : (
                <Copy aria-hidden="true" className="size-3.5" />
              )}
              {copied ? "Copied link" : "Copy link"}
            </button>
            <a
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 text-xs font-medium text-white hover:bg-emerald-700"
              href={proposal.publicUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              Open Customer View
              <ExternalLink aria-hidden="true" className="size-3.5" />
            </a>
          </div>
        )}
      </div>

      {snapshot && (
        <section className="mb-8 rounded-lg border border-emerald-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-emerald-50 text-[#059669]">
                <CheckCircle2 aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Customer acceptance details
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Accepted on{" "}
                  <time dateTime={snapshot.acceptedAt}>
                    {new Date(snapshot.acceptedAt).toLocaleString("en", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                </p>
              </div>
            </div>
            <div className="rounded-md bg-emerald-50 px-3.5 py-2 text-right">
              <p className="text-xs font-medium text-emerald-800">
                Final one-time total
              </p>
              <p className="text-xl font-semibold text-[#0F172A]">
                {formatMinorUnits(
                  snapshot.pricing.oneTimeTotalMinorUnits,
                  displayCurrency,
                )}
              </p>
              {snapshot.pricing.recurringTotalMinorUnits > 0 &&
                snapshot.pricing.selectedMaintenancePlan && (
                  <p className="mt-0.5 text-xs font-medium text-emerald-800">
                    +{" "}
                    {formatMinorUnits(
                      snapshot.pricing.recurringTotalMinorUnits,
                      displayCurrency,
                    )}{" "}
                    /{" "}
                    {snapshot.pricing.selectedMaintenancePlan.billingPeriod.toLowerCase()}
                  </p>
                )}
            </div>
          </div>

          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Accepted by
              </h3>
              <dl className="mt-2.5 space-y-1.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#64748B]">Customer name</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {snapshot.customer.name}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#64748B]">Customer email</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {snapshot.customer.email}
                  </dd>
                </div>
              </dl>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Selected configuration
              </h3>
              <div className="mt-2.5 space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[#64748B]">Base project</span>
                  <span className="font-medium text-[#0F172A]">
                    {formatMinorUnits(displayBasePrice, displayCurrency)}
                  </span>
                </div>
                {snapshot.pricing.selectedAddOns.length > 0 ? (
                  snapshot.pricing.selectedAddOns.map((addOn) => (
                    <div
                      className="flex justify-between gap-4"
                      key={addOn.id}
                    >
                      <span className="text-[#64748B]">
                        Add-on: {addOn.name}
                      </span>
                      <span className="font-medium text-[#0F172A]">
                        {formatMinorUnits(addOn.priceMinorUnits, displayCurrency)}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#64748B]">
                    No optional add-ons selected.
                  </p>
                )}
                {snapshot.pricing.selectedMaintenancePlan ? (
                  <div className="flex justify-between gap-4 border-t border-slate-100 pt-2">
                    <span className="text-[#64748B]">
                      Maintenance: {snapshot.pricing.selectedMaintenancePlan.name}
                    </span>
                    <span className="font-medium text-[#0F172A]">
                      {formatMinorUnits(
                        snapshot.pricing.selectedMaintenancePlan
                          .recurringPriceMinorUnits,
                        displayCurrency,
                      )}{" "}
                      /{" "}
                      {snapshot.pricing.selectedMaintenancePlan.billingPeriod.toLowerCase()}
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    No maintenance plan selected.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <div className="space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Commercial overview
            </h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[#64748B]">Seller company</dt>
                <dd className="mt-0.5 font-medium text-[#0F172A]">
                  {displayProposal.sellerCompany || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Client</dt>
                <dd className="mt-0.5 font-medium text-[#0F172A]">
                  {displayProposal.clientCompany ||
                    displayProposal.clientName ||
                    "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Base investment</dt>
                <dd className="mt-0.5 font-medium text-[#0F172A]">
                  {formatMinorUnits(displayBasePrice, displayCurrency)} (
                  {displayCurrency})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Estimated duration</dt>
                <dd className="mt-0.5 font-medium text-[#0F172A]">
                  {displayProposal.estimatedDuration || "—"}
                </dd>
              </div>
            </dl>
            {displayProposal.description && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-[#64748B]">Description</p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {displayProposal.description}
                </p>
              </div>
            )}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Scope of work
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              {displayProposal.scope.map((item) => (
                <li className="flex items-start gap-2" key={item}>
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-[#059669]"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {displayProposal.milestones.length > 0 && (
            <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Milestones
              </h2>
              <ul className="mt-3 space-y-3 text-sm">
                {displayProposal.milestones.map((milestone, index) => (
                  <li
                    className="rounded-md border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                    key={`${milestone.name}-${index}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#0F172A]">
                        {milestone.name}
                      </span>
                      {milestone.dueInDays !== undefined && (
                        <span className="text-xs text-[#64748B]">
                          Day {milestone.dueInDays}
                        </span>
                      )}
                    </div>
                    {milestone.description && (
                      <p className="mt-1 text-xs text-[#64748B]">
                        {milestone.description}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {displayProposal.terms && (
            <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                {snapshot ? "Accepted commercial terms" : "Commercial terms"}
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                {displayProposal.terms}
              </p>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2">
              <Activity aria-hidden="true" className="size-4 text-[#059669]" />
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Proposal activity
              </h2>
            </div>
            {proposal.activities.length === 0 ? (
              <p className="mt-3 text-xs text-[#64748B]">No activity recorded.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {proposal.activities.map((item) => (
                  <li
                    className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0"
                    key={item.id}
                  >
                    <span className="text-xs font-medium text-slate-800">
                      {activityLabels[item.eventType] ?? item.eventType}
                    </span>
                    <time
                      className="text-[11px] text-[#64748B]"
                      dateTime={item.createdAt}
                    >
                      {new Date(item.createdAt).toLocaleString("en", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
