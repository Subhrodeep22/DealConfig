"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { formatMinorUnits } from "@/lib/format-currency";

const SAMPLE_BASE_PRICE = 450000;
const SAMPLE_CURRENCY = "USD";

const sampleAddOns = [
  {
    id: "analytics",
    name: "Analytics & conversion tracking",
    priceMinorUnits: 60000,
  },
  {
    id: "performance",
    name: "Speed & SEO optimization",
    priceMinorUnits: 90000,
  },
];

const sampleMaintenance = {
  id: "care",
  name: "Monthly care & updates",
  recurringPriceMinorUnits: 35000,
};

export function InteractiveProposalPreview() {
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>(["analytics"]);
  const [includeMaintenance, setIncludeMaintenance] = useState(false);

  const addOnTotal = sampleAddOns
    .filter((item) => selectedAddOns.includes(item.id))
    .reduce((sum, item) => sum + item.priceMinorUnits, 0);

  const oneTimeTotal = SAMPLE_BASE_PRICE + addOnTotal;
  const recurringTotal = includeMaintenance
    ? sampleMaintenance.recurringPriceMinorUnits
    : 0;

  function toggleAddOn(id: string) {
    setSelectedAddOns((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669]">
            Illustrative preview
          </p>
          <h2 className="mt-1 text-base font-semibold text-[#0F172A]">
            Web Platform Redesign
          </h2>
          <p className="text-xs text-[#64748B]">
            Prepared for Northstar Goods
          </p>
        </div>
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
          Interactive
        </span>
      </div>

      <div className="mt-4 space-y-4">
        <div className="flex items-center justify-between rounded-md border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm">
          <span className="flex items-center gap-2 font-medium text-[#0F172A]">
            <CheckCircle2
              aria-hidden="true"
              className="size-4 text-[#059669]"
            />
            Core project scope
          </span>
          <span className="font-semibold text-[#0F172A]">
            {formatMinorUnits(SAMPLE_BASE_PRICE, SAMPLE_CURRENCY)}
          </span>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-600">
            Optional one-time add-ons
          </p>
          <div className="mt-2 space-y-2">
            {sampleAddOns.map((addOn) => {
              const checked = selectedAddOns.includes(addOn.id);
              return (
                <label
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-xs transition-colors ${
                    checked
                      ? "border-[#059669]/40 bg-emerald-50/60"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                  key={addOn.id}
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      checked={checked}
                      className="size-4 accent-[#059669]"
                      onChange={() => toggleAddOn(addOn.id)}
                      type="checkbox"
                    />
                    <span className="font-medium text-[#0F172A]">
                      {addOn.name}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-[#0F172A]">
                    +{formatMinorUnits(addOn.priceMinorUnits, SAMPLE_CURRENCY)}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-slate-600">
            Optional monthly maintenance
          </p>
          <label
            className={`mt-2 flex cursor-pointer items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-xs transition-colors ${
              includeMaintenance
                ? "border-[#059669]/40 bg-emerald-50/60"
                : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <input
                checked={includeMaintenance}
                className="size-4 accent-[#059669]"
                onChange={(event) => setIncludeMaintenance(event.target.checked)}
                type="checkbox"
              />
              <span className="font-medium text-[#0F172A]">
                {sampleMaintenance.name}
              </span>
            </span>
            <span className="shrink-0 font-semibold text-[#0F172A]">
              {formatMinorUnits(
                sampleMaintenance.recurringPriceMinorUnits,
                SAMPLE_CURRENCY,
              )}
              /mo
            </span>
          </label>
        </div>

        <div className="border-t border-slate-200 pt-4">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-[#64748B]">
              One-time project total
            </span>
            <span className="text-xl font-semibold tracking-tight text-[#0F172A]">
              {formatMinorUnits(oneTimeTotal, SAMPLE_CURRENCY)}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xs text-[#64748B]">
              Recurring maintenance
            </span>
            <span className="text-sm font-semibold text-[#059669]">
              {recurringTotal > 0
                ? `${formatMinorUnits(recurringTotal, SAMPLE_CURRENCY)} / month`
                : "None selected"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
