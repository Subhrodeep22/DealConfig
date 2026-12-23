"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, FileText } from "lucide-react";
import type { PublicProposal } from "@/lib/services/proposal-lifecycle";

type Props = {
  proposal: PublicProposal;
  slug: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatMinorUnits(amount: number, currency: string) {
  const fractionDigits = new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits ?? 2;
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount / 10 ** fractionDigits);
}

export function PublicProposalView({ proposal, slug }: Props) {
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>(
    proposal.acceptance?.selectedAddOns.map((addOn) => addOn.id) ?? [],
  );
  const [maintenancePlanId, setMaintenancePlanId] = useState(
    proposal.acceptance?.selectedMaintenancePlan?.id ?? "",
  );
  const [customerName, setCustomerName] = useState(proposal.clientName ?? "");
  const [customerEmail, setCustomerEmail] = useState("");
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
    }).catch(() => {
      console.warn("Proposal view tracking request failed.");
    });
  }, [slug]);

  const selectedAddOns = useMemo(
    () =>
      proposal.addOns.filter((addOn) =>
        selectedAddOnIds.includes(addOn.id),
      ),
    [proposal.addOns, selectedAddOnIds],
  );
  const selectedPlan = proposal.maintenancePlans.find(
    (plan) => plan.id === maintenancePlanId,
  );
  const oneTimeTotal =
    acceptedAt && acceptedOneTimeTotal !== null
      ? acceptedOneTimeTotal
      : proposal.basePriceMinorUnits +
        selectedAddOns.reduce(
          (total, addOn) => total + addOn.priceMinorUnits,
          0,
        );

  function toggleAddOn(id: string) {
    setSelectedAddOnIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  async function submitAcceptance(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
            : "We couldn't record your acceptance. Please try again.";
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
          setAcceptedRecurringTotal(
            result.pricing.recurringTotalMinorUnits,
          );
        }
      }
    } catch {
      setError("The proposal service is unavailable. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <header className="mb-8">
        <p className="text-sm font-semibold text-emerald-700">
          {proposal.sellerCompany || "DealConfig proposal"}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
          {proposal.title}
        </h1>
        {proposal.clientCompany && (
          <p className="mt-2 text-sm text-slate-600">
            Prepared for {proposal.clientCompany}
          </p>
        )}
      </header>

      {acceptedAt ? (
        <section className="rounded-xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
          <CheckCircle2
            aria-hidden="true"
            className="size-8 text-emerald-700"
          />
          <h2 className="mt-4 text-xl font-semibold text-slate-950">
            Proposal accepted
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Your acceptance was recorded at{" "}
            <time dateTime={acceptedAt}>{acceptedAt}</time>.
          </p>
          <p className="mt-4 text-sm text-slate-700">
            One-time total:{" "}
            <strong>
              {formatMinorUnits(oneTimeTotal, proposal.currency)}
            </strong>
          </p>
          {selectedPlan && (
            <p className="mt-1 text-sm text-slate-700">
              Recurring:{" "}
              <strong>
                {formatMinorUnits(
                  acceptedAt && acceptedRecurringTotal !== null
                    ? acceptedRecurringTotal
                    : selectedPlan.recurringPriceMinorUnits,
                  proposal.currency,
                )}{" "}
                / {selectedPlan.billingPeriod.toLowerCase()}
              </strong>
            </p>
          )}
        </section>
      ) : (
        <form
          className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
          onSubmit={submitAcceptance}
        >
          {proposal.description && (
            <section>
              <h2 className="text-sm font-semibold text-slate-950">
                Project overview
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                {proposal.description}
              </p>
            </section>
          )}

          <section>
            <h2 className="text-sm font-semibold text-slate-950">
              Scope of work
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              {proposal.scope.map((item) => (
                <li className="flex gap-2" key={item}>
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-emerald-700"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {proposal.milestones.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-slate-950">
                Project milestones
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                {proposal.milestones.map((milestone, index) => (
                  <li key={`${milestone.name}-${index}`}>
                    <span className="font-medium">{milestone.name}</span>
                    {milestone.description && (
                      <span className="text-slate-600">
                        {" "}
                        — {milestone.description}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {proposal.addOns.length > 0 && (
            <fieldset>
              <legend className="text-sm font-semibold text-slate-950">
                Optional one-time add-ons
              </legend>
              <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                {proposal.addOns.map((addOn) => (
                  <label
                    className="flex cursor-pointer items-start gap-3 p-4"
                    key={addOn.id}
                  >
                    <input
                      checked={selectedAddOnIds.includes(addOn.id)}
                      className="mt-1 accent-emerald-700"
                      disabled={submitting}
                      onChange={() => toggleAddOn(addOn.id)}
                      type="checkbox"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-3 text-sm font-medium text-slate-900">
                        <span>{addOn.name}</span>
                        <span className="shrink-0">
                          {formatMinorUnits(
                            addOn.priceMinorUnits,
                            proposal.currency,
                          )}
                        </span>
                      </span>
                      {addOn.description && (
                        <span className="mt-1 block text-sm text-slate-600">
                          {addOn.description}
                        </span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {proposal.maintenancePlans.length > 0 && (
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-950">
                Optional recurring maintenance
              </span>
              <select
                className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus-visible:border-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-600/10"
                disabled={submitting}
                onChange={(event) => setMaintenancePlanId(event.target.value)}
                value={maintenancePlanId}
              >
                <option value="">No maintenance plan</option>
                {proposal.maintenancePlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} —{" "}
                    {formatMinorUnits(
                      plan.recurringPriceMinorUnits,
                      proposal.currency,
                    )}{" "}
                    / {plan.billingPeriod.toLowerCase()}
                  </option>
                ))}
              </select>
            </label>
          )}

          <section className="rounded-lg bg-slate-50 p-4">
            <div className="flex justify-between gap-4 text-sm text-slate-700">
              <span>One-time project total</span>
              <strong>{formatMinorUnits(oneTimeTotal, proposal.currency)}</strong>
            </div>
            {selectedPlan && (
              <div className="mt-2 flex justify-between gap-4 text-sm text-slate-700">
                <span>Recurring maintenance</span>
                <strong>
                  {formatMinorUnits(
                    selectedPlan.recurringPriceMinorUnits,
                    proposal.currency,
                  )}{" "}
                  / {selectedPlan.billingPeriod.toLowerCase()}
                </strong>
              </div>
            )}
            {proposal.estimatedDuration && (
              <p className="mt-3 text-xs text-slate-500">
                Estimated duration: {proposal.estimatedDuration}
              </p>
            )}
          </section>

          {proposal.terms && (
            <section>
              <h2 className="text-sm font-semibold text-slate-950">
                Commercial terms
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                {proposal.terms}
              </p>
            </section>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 text-sm font-medium text-slate-700">
              <span>Your name</span>
              <input
                autoComplete="name"
                className="h-11 w-full rounded-md border border-slate-300 px-3 outline-none focus-visible:border-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-600/10"
                disabled={submitting}
                maxLength={120}
                onChange={(event) => setCustomerName(event.target.value)}
                required
                value={customerName}
              />
            </label>
            <label className="space-y-2 text-sm font-medium text-slate-700">
              <span>Email address</span>
              <input
                autoComplete="email"
                className="h-11 w-full rounded-md border border-slate-300 px-3 outline-none focus-visible:border-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-600/10"
                disabled={submitting}
                maxLength={254}
                onChange={(event) => setCustomerEmail(event.target.value)}
                required
                type="email"
                value={customerEmail}
              />
            </label>
          </div>

          {error && (
            <p
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
              role="alert"
            >
              {error}
            </p>
          )}

          <button
            className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={submitting}
            type="submit"
          >
            <FileText aria-hidden="true" className="size-4" />
            {submitting ? "Recording acceptance..." : "Accept proposal"}
          </button>
          <p className="text-xs leading-5 text-slate-500">
            Your acceptance will be recorded as a commercial acknowledgement,
            not as an electronic signature.
          </p>
        </form>
      )}
      <footer className="mt-6 text-center text-xs text-slate-500">
        Proposal shared securely through DealConfig
      </footer>
    </main>
  );
}
