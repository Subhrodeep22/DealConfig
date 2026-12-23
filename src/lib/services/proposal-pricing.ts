import {
  proposalCurrencySchema,
  type ProposalCurrency,
} from "@/lib/services/proposal-currency";

const MAX_MINOR_UNITS = BigInt(2_147_483_647);

export type PricedAddOn = {
  id: string;
  name: string;
  description?: string;
  priceMinorUnits: number;
};

export type PricedMaintenancePlan = {
  id: string;
  name: string;
  description?: string;
  recurringPriceMinorUnits: number;
  billingPeriod: "MONTHLY" | "YEARLY";
};

export type ProposalPricingInput = {
  currency: unknown;
  basePrice: unknown;
  addOns: unknown;
  maintenancePlans: unknown;
};

export type ProposalPricingSelection = {
  addOnIds: readonly string[];
  maintenancePlanId?: string | null;
};

export type ProposalPricingBreakdown = {
  currency: ProposalCurrency;
  basePriceMinorUnits: number;
  selectedAddOns: PricedAddOn[];
  selectedMaintenancePlan: PricedMaintenancePlan | null;
  oneTimeTotalMinorUnits: number;
  recurringTotalMinorUnits: number;
};

export class ProposalPricingError extends Error {
  constructor(
    readonly code:
      | "INVALID_PROPOSAL_PRICING"
      | "DUPLICATE_SELECTION"
      | "UNKNOWN_SELECTION"
      | "AMOUNT_OVERFLOW",
  ) {
    super(code);
    this.name = "ProposalPricingError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readMinorUnits(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    BigInt(value) > MAX_MINOR_UNITS
  ) {
    throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
  }
  return value;
}

function readOptionalDescription(value: unknown) {
  return typeof value === "string" && value.length > 0
    ? { description: value }
    : {};
}

export function readProposalAddOns(value: unknown): PricedAddOn[] {
  if (!Array.isArray(value)) {
    throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
  }

  const ids = new Set<string>();
  return value.map((entry, index) => {
    if (!isRecord(entry) || typeof entry.name !== "string" || !entry.name) {
      throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
    }
    const id =
      typeof entry.id === "string" && entry.id
        ? entry.id
        : `legacy-addon-${index + 1}`;
    if (ids.has(id)) {
      throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
    }
    ids.add(id);

    return {
      id,
      name: entry.name,
      ...readOptionalDescription(entry.description),
      priceMinorUnits: readMinorUnits(entry.priceMinorUnits),
    };
  });
}

export function readProposalMaintenancePlans(
  value: unknown,
): PricedMaintenancePlan[] {
  if (!Array.isArray(value)) {
    throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
  }

  const ids = new Set<string>();
  return value.map((entry, index) => {
    if (
      !isRecord(entry) ||
      typeof entry.name !== "string" ||
      !entry.name ||
      (entry.billingPeriod !== "MONTHLY" &&
        entry.billingPeriod !== "YEARLY")
    ) {
      throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
    }
    const id =
      typeof entry.id === "string" && entry.id
        ? entry.id
        : `legacy-plan-${index + 1}`;
    if (ids.has(id)) {
      throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
    }
    ids.add(id);

    return {
      id,
      name: entry.name,
      ...readOptionalDescription(entry.description),
      recurringPriceMinorUnits: readMinorUnits(
        entry.recurringPriceMinorUnits,
      ),
      billingPeriod: entry.billingPeriod,
    };
  });
}

export function calculateProposalPricing(
  proposal: ProposalPricingInput,
  selection: ProposalPricingSelection,
): ProposalPricingBreakdown {
  const parsedCurrency = proposalCurrencySchema.safeParse(proposal.currency);
  if (!parsedCurrency.success || !Array.isArray(selection.addOnIds)) {
    throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
  }
  const currency = parsedCurrency.data;
  const basePriceMinorUnits = readMinorUnits(proposal.basePrice);
  const addOns = readProposalAddOns(proposal.addOns);
  const maintenancePlans = readProposalMaintenancePlans(
    proposal.maintenancePlans,
  );

  const selectedIds = new Set<string>();
  for (const id of selection.addOnIds) {
    if (typeof id !== "string" || !id || selectedIds.has(id)) {
      throw new ProposalPricingError("DUPLICATE_SELECTION");
    }
    selectedIds.add(id);
  }

  const addOnsById = new Map(addOns.map((addOn) => [addOn.id, addOn]));
  const selectedAddOns = selection.addOnIds.map((id) => {
    const addOn = addOnsById.get(id);
    if (!addOn) {
      throw new ProposalPricingError("UNKNOWN_SELECTION");
    }
    return addOn;
  });

  let selectedMaintenancePlan: PricedMaintenancePlan | null = null;
  if (selection.maintenancePlanId) {
    selectedMaintenancePlan =
      maintenancePlans.find(
        (plan) => plan.id === selection.maintenancePlanId,
      ) ?? null;
    if (!selectedMaintenancePlan) {
      throw new ProposalPricingError("UNKNOWN_SELECTION");
    }
  }

  const oneTimeTotal = [
    BigInt(basePriceMinorUnits),
    ...selectedAddOns.map((addOn) => BigInt(addOn.priceMinorUnits)),
  ].reduce((total, amount) => total + amount, BigInt(0));
  const recurringTotal = BigInt(
    selectedMaintenancePlan?.recurringPriceMinorUnits ?? 0,
  );
  if (oneTimeTotal > MAX_MINOR_UNITS || recurringTotal > MAX_MINOR_UNITS) {
    throw new ProposalPricingError("AMOUNT_OVERFLOW");
  }

  return {
    currency,
    basePriceMinorUnits,
    selectedAddOns,
    selectedMaintenancePlan,
    oneTimeTotalMinorUnits: Number(oneTimeTotal),
    recurringTotalMinorUnits: Number(recurringTotal),
  };
}
