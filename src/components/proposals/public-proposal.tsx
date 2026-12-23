"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { formatMinorUnits } from "@/lib/format-currency";
import type { PublicProposal } from "@/lib/services/proposal-lifecycle";
import { calculateProposalPricing } from "@/lib/services/proposal-pricing";

type Props = {
  proposal: PublicProposal;
  slug: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function PublicProposalView({ proposal, slug }: Props) {
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>(
    proposal.acceptance?.selectedAddOns.map((addOn) => addOn.id) ?? [],
  );
  const [maintenancePlanId, setMaintenancePlanId] = useState(
    proposal.acceptance?.selectedMaintenancePlan?.id ?? "",
  );
  const [customerName, setCustomerName] = useState(proposal.clientName ?? "");
  const [customerEmail, setCustomerEmail] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [acceptedAt, setAcceptedAt] = useState(proposal.acceptedAt);
  const [acceptedOneTimeTotal, setAcceptedOneTimeTotal] = useState(
    proposal.acceptance?.oneTimeTotalMinorUnits ?? null,
  );
  const [acceptedRecurringTotal, setAcceptedRecurringTotal] = useState(
    proposal.acceptance?.recurringTotalMinorUnits ?? null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/public/${encodeURIComponent(slug)}/view`, {
      method: "POST",
    }).catch(() => {});
  }, [slug]);

  const previewPricing = useMemo(() => {
    try {
      return calculateProposalPricing(
        {
          currency: proposal.currency,
          basePrice: proposal.basePriceMinorUnits,
          addOns: proposal.addOns,
          maintenancePlans: proposal.maintenancePlans,
        },
        {
          addOnIds: selectedAddOnIds,
          maintenancePlanId: maintenancePlanId || null,
        },
      );
    } catch {
      return null;
    }
  }, [
    proposal.currency,
    proposal.basePriceMinorUnits,
    proposal.addOns,
    proposal.maintenancePlans,
    selectedAddOnIds,
    maintenancePlanId,
  ]);

  const oneTimeTotal =
    acceptedAt && acceptedOneTimeTotal !== null
      ? acceptedOneTimeTotal
      : (previewPricing?.oneTimeTotalMinorUnits ?? proposal.basePriceMinorUnits);

  const selectedPlan =
    previewPricing?.selectedMaintenancePlan ??
    proposal.maintenancePlans.find((plan) => plan.id === maintenancePlanId) ??
    null;

  const recurringTotal =
    acceptedAt && acceptedRecurringTotal !== null
      ? acceptedRecurringTotal
      : (previewPricing?.recurringTotalMinorUnits ?? 0);

  const canSubmit =
    customerName.trim().length > 0 &&
    EMAIL_PATTERN.test(customerEmail.trim()) &&
    termsAccepted &&
    !submitting;

  function toggleAddOn(id: string) {
    setSelectedAddOnIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  async function submitAcceptance(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch(
        `/api/public/${encodeURIComponent(slug)}/accept`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            customerName,
            customerEmail,
            selectedAddOnIds,
            maintenancePlanId: maintenancePlanId || null,
          }),
        },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          isRecord(result) &&
          isRecord(result.error) &&
          typeof result.error.message === "string"
            ? result.error.message
            : "We could not record your acceptance. Please try again.";
        setError(message);
        return;
      }

      const accepted =
        isRecord(result) && typeof result.acceptedAt === "string"
          ? result.acceptedAt
          : new Date().toISOString();
      setAcceptedAt(accepted);
      if (isRecord(result) && isRecord(result.pricing)) {
        if (typeof result.pricing.oneTimeTotalMinorUnits === "number") {
          setAcceptedOneTimeTotal(result.pricing.oneTimeTotalMinorUnits);
        }
        if (typeof result.pricing.recurringTotalMinorUnits === "number") {
          setAcceptedRecurringTotal(result.pricing.recurringTotalMinorUnits);
        }
      }
    } catch {
      setError("The proposal service is unavailable. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <BrandMark />
            <span className="hidden h-5 w-px bg-slate-200 sm:inline-block" />
            <span className="hidden text-xs font-medium text-[#64748B] sm:inline">
              Commercial proposal
            </span>
          </div>
          {proposal.expiresAt && !acceptedAt && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-600">
              <Calendar aria-hidden="true" className="size-3.5 text-[#059669]" />
              <span>
                Valid until{" "}
                {new Date(proposal.expiresAt).toLocaleDateString("en", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>
          )}
        </div>
      </div>

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
        <header className="mb-8 rounded-lg border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#059669]">
            {proposal.sellerCompany || "Commercial proposal"}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#0F172A] sm:text-3xl">
            {proposal.title}
          </h1>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#64748B]">
            {(proposal.clientCompany || proposal.clientName) && (
              <span>
                Prepared for{" "}
                <strong className="font-medium text-[#0F172A]">
                  {proposal.clientCompany || proposal.clientName}
                </strong>
              </span>
            )}
            {proposal.estimatedDuration && (
              <span className="inline-flex items-center gap-1.5">
                <Clock aria-hidden="true" className="size-4 text-slate-400" />
                Estimated timeline: {proposal.estimatedDuration}
              </span>
            )}
          </div>
        </header>

        {acceptedAt ? (
          <section className="mx-auto max-w-3xl rounded-lg border border-emerald-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex items-start gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-emerald-50 text-[#059669]">
                <CheckCircle2 aria-hidden="true" className="size-6" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#059669]">
                  Commercial acknowledgement recorded
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-[#0F172A]">
                  Proposal accepted
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-[#64748B]">
                  Recorded on{" "}
                  <time dateTime={acceptedAt}>
                    {new Date(acceptedAt).toLocaleString("en", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                  .
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#64748B]">Base project investment</span>
                <span className="font-medium text-[#0F172A]">
                  {formatMinorUnits(
                    proposal.basePriceMinorUnits,
                    proposal.currency,
                  )}
                </span>
              </div>
              {(previewPricing?.selectedAddOns ?? []).map((addOn) => (
                <div
                  className="flex items-center justify-between text-sm"
                  key={addOn.id}
                >
                  <span className="text-[#64748B]">Add-on: {addOn.name}</span>
                  <span className="font-medium text-[#0F172A]">
                    {formatMinorUnits(addOn.priceMinorUnits, proposal.currency)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-semibold text-[#0F172A]">
                <span>Accepted one-time total</span>
                <span>{formatMinorUnits(oneTimeTotal, proposal.currency)}</span>
              </div>
              {selectedPlan && recurringTotal > 0 && (
                <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-sm">
                  <span className="text-[#64748B]">
                    Recurring maintenance ({selectedPlan.name})
                  </span>
                  <span className="font-semibold text-[#0F172A]">
                    {formatMinorUnits(recurringTotal, proposal.currency)} /{" "}
                    {selectedPlan.billingPeriod.toLowerCase()}
                  </span>
                </div>
              )}
            </div>
          </section>
        ) : (
          <form
            className="grid gap-8 lg:grid-cols-[1fr_360px] lg:items-start"
            onSubmit={submitAcceptance}
          >
            <div className="space-y-6">
              {proposal.description && (
                <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
                  <h2 className="text-base font-semibold text-[#0F172A]">
                    Project overview
                  </h2>
                  <p className="mt-2.5 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                    {proposal.description}
                  </p>
                </section>
              )}

              <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-base font-semibold text-[#0F172A]">
                    Scope &amp; deliverables
                  </h2>
                  <span className="text-sm font-semibold text-[#0F172A]">
                    {formatMinorUnits(
                      proposal.basePriceMinorUnits,
                      proposal.currency,
                    )}
                  </span>
                </div>
                <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
                  {proposal.scope.map((item) => (
                    <li className="flex items-start gap-2.5" key={item}>
                      <CheckCircle2
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-[#059669]"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {proposal.milestones.length > 0 && (
                <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
                  <h2 className="text-base font-semibold text-[#0F172A]">
                    Delivery milestones
                  </h2>
                  <ol className="mt-4 space-y-3">
                    {proposal.milestones.map((milestone, index) => (
                      <li
                        className="rounded-md border border-slate-200 bg-slate-50/70 p-4"
                        key={`${milestone.name}-${index}`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm font-medium text-[#0F172A]">
                            {milestone.name}
                          </span>
                          {milestone.dueInDays !== undefined && (
                            <span className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                              Day {milestone.dueInDays}
                            </span>
                          )}
                        </div>
                        {milestone.description && (
                          <p className="mt-1.5 text-xs leading-5 text-[#64748B]">
                            {milestone.description}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {proposal.addOns.length > 0 && (
                <section
                  aria-labelledby="optional-addons-heading"
                  className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <h2
                    className="text-base font-semibold text-[#0F172A]"
                    id="optional-addons-heading"
                  >
                    Optional one-time add-ons
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Select any additional capabilities to include in your
                    one-time project investment.
                  </p>
                  <div
                    aria-labelledby="optional-addons-heading"
                    className="mt-4 space-y-2.5"
                    role="group"
                  >
                    {proposal.addOns.map((addOn) => {
                      const checked = selectedAddOnIds.includes(addOn.id);
                      return (
                        <label
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors focus-within:ring-2 focus-within:ring-[#059669]/25 ${
                            checked
                              ? "border-[#059669]/50 bg-emerald-50/70"
                              : "border-slate-200 bg-white hover:bg-slate-50/70"
                          }`}
                          key={addOn.id}
                        >
                          <input
                            checked={checked}
                            className="mt-1 size-4 shrink-0 accent-[#059669]"
                            disabled={submitting}
                            onChange={() => toggleAddOn(addOn.id)}
                            type="checkbox"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex justify-between gap-3 text-sm font-medium text-[#0F172A]">
                              <span>{addOn.name}</span>
                              <span
                                className={`shrink-0 font-semibold ${
                                  checked ? "text-[#059669]" : "text-[#0F172A]"
                                }`}
                              >
                                {formatMinorUnits(
                                  addOn.priceMinorUnits,
                                  proposal.currency,
                                )}
                              </span>
                            </span>
                            {addOn.description && (
                              <span className="mt-1 block text-xs leading-5 text-[#64748B]">
                                {addOn.description}
                              </span>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </section>
              )}

              {proposal.maintenancePlans.length > 0 && (
                <section
                  aria-labelledby="optional-maintenance-heading"
                  className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <h2
                    className="text-base font-semibold text-[#0F172A]"
                    id="optional-maintenance-heading"
                  >
                    Optional recurring maintenance
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Choose an ongoing support plan, billed separately from the
                    one-time project total.
                  </p>
                  <div
                    aria-labelledby="optional-maintenance-heading"
                    className="mt-4 space-y-2.5"
                    role="radiogroup"
                  >
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors focus-within:ring-2 focus-within:ring-[#059669]/25 ${
                        maintenancePlanId === ""
                          ? "border-slate-300 bg-slate-50"
                          : "border-slate-200 bg-white hover:bg-slate-50/70"
                      }`}
                    >
                      <input
                        checked={maintenancePlanId === ""}
                        className="mt-1 size-4 shrink-0 accent-[#059669]"
                        disabled={submitting}
                        name="maintenance-plan"
                        onChange={() => setMaintenancePlanId("")}
                        type="radio"
                        value=""
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-[#0F172A]">
                          No maintenance plan
                        </span>
                        <span className="mt-0.5 block text-xs text-[#64748B]">
                          Proceed with the one-time project scope only.
                        </span>
                      </span>
                    </label>

                    {proposal.maintenancePlans.map((plan) => {
                      const selected = maintenancePlanId === plan.id;
                      return (
                        <label
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors focus-within:ring-2 focus-within:ring-[#059669]/25 ${
                            selected
                              ? "border-[#059669]/50 bg-emerald-50/70"
                              : "border-slate-200 bg-white hover:bg-slate-50/70"
                          }`}
                          key={plan.id}
                        >
                          <input
                            checked={selected}
                            className="mt-1 size-4 shrink-0 accent-[#059669]"
                            disabled={submitting}
                            name="maintenance-plan"
                            onChange={() => setMaintenancePlanId(plan.id)}
                            type="radio"
                            value={plan.id}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex justify-between gap-3 text-sm font-medium text-[#0F172A]">
                              <span>{plan.name}</span>
                              <span
                                className={`shrink-0 font-semibold ${
                                  selected ? "text-[#059669]" : "text-[#0F172A]"
                                }`}
                              >
                                {formatMinorUnits(
                                  plan.recurringPriceMinorUnits,
                                  proposal.currency,
                                )}{" "}
                                / {plan.billingPeriod.toLowerCase()}
                              </span>
                            </span>
                            {plan.description && (
                              <span className="mt-1 block text-xs leading-5 text-[#64748B]">
                                {plan.description}
                              </span>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </section>
              )}

              {proposal.terms && (
                <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
                  <h2 className="text-base font-semibold text-[#0F172A]">
                    Commercial terms
                  </h2>
                  <div className="mt-3 rounded-md border border-slate-100 bg-slate-50/60 p-4">
                    <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                      {proposal.terms}
                    </p>
                  </div>
                </section>
              )}
            </div>

            <aside className="lg:sticky lg:top-8">
              <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Investment summary
                </h2>

                <div className="mt-4 space-y-2.5 border-b border-slate-100 pb-4 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-[#64748B]">Base project</span>
                    <span className="font-medium text-[#0F172A]">
                      {formatMinorUnits(
                        proposal.basePriceMinorUnits,
                        proposal.currency,
                      )}
                    </span>
                  </div>
                  {(previewPricing?.selectedAddOns ?? []).map((addOn) => (
                    <div
                      className="flex justify-between gap-3"
                      key={addOn.id}
                    >
                      <span className="truncate text-[#64748B]">
                        {addOn.name}
                      </span>
                      <span className="shrink-0 font-medium text-[#0F172A]">
                        {formatMinorUnits(
                          addOn.priceMinorUnits,
                          proposal.currency,
                        )}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 space-y-2 border-b border-slate-100 pb-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium text-[#0F172A]">
                      One-time project total
                    </span>
                    <span className="text-2xl font-semibold tracking-tight text-[#0F172A]">
                      {formatMinorUnits(oneTimeTotal, proposal.currency)}
                    </span>
                  </div>

                  {selectedPlan && (
                    <div className="flex items-baseline justify-between gap-3 pt-1">
                      <span className="text-xs text-[#64748B]">
                        Recurring maintenance ({selectedPlan.name})
                      </span>
                      <span className="text-sm font-semibold text-[#059669]">
                        {formatMinorUnits(
                          selectedPlan.recurringPriceMinorUnits,
                          proposal.currency,
                        )}{" "}
                        / {selectedPlan.billingPeriod.toLowerCase()}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-5 space-y-4">
                  <div>
                    <label
                      className="block text-xs font-medium text-slate-700"
                      htmlFor="customer-name"
                    >
                      Your full name
                    </label>
                    <input
                      autoComplete="name"
                      className="mt-1.5 h-10 w-full rounded-md border border-slate-200 px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                      disabled={submitting}
                      id="customer-name"
                      maxLength={120}
                      onChange={(event) => setCustomerName(event.target.value)}
                      required
                      value={customerName}
                    />
                  </div>

                  <div>
                    <label
                      className="block text-xs font-medium text-slate-700"
                      htmlFor="customer-email"
                    >
                      Work email address
                    </label>
                    <input
                      autoComplete="email"
                      className="mt-1.5 h-10 w-full rounded-md border border-slate-200 px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                      disabled={submitting}
                      id="customer-email"
                      maxLength={254}
                      onChange={(event) => setCustomerEmail(event.target.value)}
                      required
                      type="email"
                      value={customerEmail}
                    />
                  </div>

                  <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-5 text-slate-600">
                    <input
                      checked={termsAccepted}
                      className="mt-0.5 size-4 accent-[#059669]"
                      disabled={submitting}
                      onChange={(event) => setTermsAccepted(event.target.checked)}
                      required
                      type="checkbox"
                    />
                    <span>
                      I have reviewed and agree to the commercial terms and
                      pricing above.
                    </span>
                  </label>

                  {error && (
                    <div
                      className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                      role="alert"
                    >
                      <AlertCircle
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0"
                      />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#059669] px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={!canSubmit}
                    type="submit"
                  >
                    {submitting ? (
                      <Loader2
                        aria-hidden="true"
                        className="size-4 animate-spin"
                      />
                    ) : (
                      <FileText aria-hidden="true" className="size-4" />
                    )}
                    {submitting ? "Recording acceptance..." : "Accept Proposal"}
                  </button>

                  <p className="flex items-start gap-1.5 text-[11px] leading-4 text-[#64748B]">
                    <ShieldCheck
                      aria-hidden="true"
                      className="mt-0.5 size-3.5 shrink-0 text-slate-400"
                    />
                    <span>
                      Acceptance records a commercial acknowledgement snapshot
                      and is not a legally certified electronic signature.
                    </span>
                  </p>
                </div>
              </div>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}
