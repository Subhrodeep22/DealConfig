import { describe, expect, it } from "vitest";
import {
  calculateProposalPricing,
  ProposalPricingError,
} from "../src/lib/services/proposal-pricing";

const proposal = {
  currency: "USD",
  basePrice: 10000,
  addOns: [
    { id: "design", name: "Design", priceMinorUnits: 2500 },
    { id: "analytics", name: "Analytics", priceMinorUnits: 750 },
  ],
  maintenancePlans: [
    {
      id: "monthly",
      name: "Monthly support",
      recurringPriceMinorUnits: 3200,
      billingPeriod: "MONTHLY",
    },
    {
      id: "annual",
      name: "Annual support",
      recurringPriceMinorUnits: 30000,
      billingPeriod: "YEARLY",
    },
  ],
};

describe("proposal pricing", () => {
  it("calculates a base-only proposal as a one-time amount", () => {
    expect(
      calculateProposalPricing(
        { ...proposal, addOns: [], maintenancePlans: [] },
        { addOnIds: [] },
      ),
    ).toMatchObject({
      currency: "USD",
      basePriceMinorUnits: 10000,
      oneTimeTotalMinorUnits: 10000,
      recurringTotalMinorUnits: 0,
      selectedAddOns: [],
      selectedMaintenancePlan: null,
    });
  });

  it("adds multiple one-time add-ons without combining recurring charges", () => {
    const result = calculateProposalPricing(proposal, {
      addOnIds: ["design", "analytics"],
      maintenancePlanId: "monthly",
    });

    expect(result.oneTimeTotalMinorUnits).toBe(13250);
    expect(result.recurringTotalMinorUnits).toBe(3200);
    expect(result.selectedMaintenancePlan?.billingPeriod).toBe("MONTHLY");
  });

  it("supports zero-decimal currencies without changing minor-unit totals", () => {
    const result = calculateProposalPricing(
      {
        currency: "JPY",
        basePrice: 100,
        addOns: [{ id: "delivery", name: "Delivery", priceMinorUnits: 20 }],
        maintenancePlans: [],
      },
      { addOnIds: ["delivery"] },
    );

    expect(result).toMatchObject({
      currency: "JPY",
      oneTimeTotalMinorUnits: 120,
      recurringTotalMinorUnits: 0,
    });
  });

  it("rejects duplicate and unknown selections", () => {
    expect(() =>
      calculateProposalPricing(proposal, {
        addOnIds: ["design", "design"],
      }),
    ).toThrowError(ProposalPricingError);
    expect(() =>
      calculateProposalPricing(proposal, { addOnIds: ["unknown"] }),
    ).toThrowError(ProposalPricingError);
    expect(() =>
      calculateProposalPricing(proposal, {
        addOnIds: [],
        maintenancePlanId: "unknown",
      }),
    ).toThrowError(ProposalPricingError);
  });

  it("rejects invalid stored amounts and integer overflow", () => {
    expect(() =>
      calculateProposalPricing(
        { ...proposal, basePrice: -1 },
        { addOnIds: [] },
      ),
    ).toThrowError(ProposalPricingError);
    expect(() =>
      calculateProposalPricing(
        {
          ...proposal,
          basePrice: 2_147_483_640,
          addOns: [
            { id: "extra", name: "Extra", priceMinorUnits: 10 },
          ],
        },
        { addOnIds: ["extra"] },
      ),
    ).toThrowError(ProposalPricingError);
  });
});
