import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { appOrigin } from "@/lib/mcp/config";
import { prisma } from "@/lib/prisma";
import {
  calculateProposalPricing,
  ProposalPricingError,
  readProposalAddOns,
  readProposalMaintenancePlans,
} from "@/lib/services/proposal-pricing";
import {
  ProposalNotFoundError,
  toMinorUnits,
  updateProposalInputSchema,
} from "@/lib/services/proposals";
import {
  proposalCurrencySchema,
  type ProposalCurrency,
} from "@/lib/services/proposal-currency";

const slugSchema = z.string().min(16).max(64).regex(/^[A-Za-z0-9_-]+$/);
const proposalIdSchema = z.string().trim().min(1).max(128);

export class ProposalStateConflictError extends Error {
  constructor() {
    super("This proposal can no longer be changed in its current state.");
    this.name = "ProposalStateConflictError";
  }
}

export class ProposalExpiredError extends Error {
  constructor() {
    super("This proposal has expired.");
    this.name = "ProposalExpiredError";
  }
}

export class ProposalAlreadyAcceptedError extends Error {
  constructor() {
    super("This proposal has already been accepted.");
    this.name = "ProposalAlreadyAcceptedError";
  }
}

export class ProposalNotPublishableError extends Error {
  constructor(readonly missingFields: string[]) {
    super("Complete the required commercial details before publishing.");
    this.name = "ProposalNotPublishableError";
  }
}

export type PublicProposal = {
  status: "PUBLISHED" | "ACCEPTED";
  title: string;
  clientName: string | null;
  clientCompany: string | null;
  sellerCompany: string | null;
  description: string | null;
  currency: ProposalCurrency;
  basePriceMinorUnits: number;
  scope: string[];
  addOns: ReturnType<typeof readProposalAddOns>;
  maintenancePlans: ReturnType<typeof readProposalMaintenancePlans>;
  milestones: {
    name: string;
    description?: string;
    dueInDays?: number;
  }[];
  estimatedDuration: string | null;
  terms: string | null;
  expiresAt: string | null;
  publishedAt: string | null;
  acceptedAt: string | null;
  acceptance: {
    selectedAddOns: ReturnType<typeof readProposalAddOns>;
    selectedMaintenancePlan: ReturnType<
      typeof readProposalMaintenancePlans
    >[number] | null;
    oneTimeTotalMinorUnits: number;
    recurringTotalMinorUnits: number;
  } | null;
};

export const acceptProposalInputSchema = z
  .object({
    customerName: z.string().trim().min(1).max(120),
    customerEmail: z.email().trim().max(254),
    selectedAddOnIds: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
    maintenancePlanId: z.string().trim().min(1).max(80).nullable().optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    if (new Set(input.selectedAddOnIds).size !== input.selectedAddOnIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["selectedAddOnIds"],
        message: "Add-on selections must not contain duplicates.",
      });
    }
  });

function hasOwn(value: object, key: string) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function toMinorUnitsForPatch(
  amount: string,
  currency: ProposalCurrency,
  path: (string | number)[],
) {
  try {
    return toMinorUnits(amount, currency);
  } catch (error) {
    throw new z.ZodError([
      {
        code: "custom",
        path,
        message:
          error instanceof Error ? error.message : "Invalid monetary amount.",
      },
    ]);
  }
}

function addOnData(input: {
  name: string;
  description?: string;
  price: string;
}, currency: ProposalCurrency, index: number) {
  return {
    id: randomUUID(),
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    priceMinorUnits: toMinorUnitsForPatch(
      input.price,
      currency,
      ["addOns", index, "price"],
    ),
  };
}

function maintenancePlanData(input: {
  name: string;
  description?: string;
  recurringPrice: string;
  billingPeriod: "MONTHLY" | "YEARLY";
}, currency: ProposalCurrency, index: number) {
  return {
    id: randomUUID(),
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    recurringPriceMinorUnits: toMinorUnitsForPatch(
      input.recurringPrice,
      currency,
      ["maintenancePlans", index, "recurringPrice"],
    ),
    billingPeriod: input.billingPeriod,
  };
}

function milestoneData(input: {
  name: string;
  description?: string;
  dueInDays?: number;
}) {
  return {
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    ...(input.dueInDays !== undefined ? { dueInDays: input.dueInDays } : {}),
  };
}

export async function updateProposal(
  userId: string,
  proposalId: string,
  input: unknown,
) {
  const id = proposalIdSchema.parse(proposalId);
  const patch = updateProposalInputSchema.parse(input);

  await prisma.$transaction(async (transaction) => {
    const current = await transaction.proposal.findFirst({
      where: { id, userId },
    });
    if (!current) {
      throw new ProposalNotFoundError();
    }
    if (current.status !== "DRAFT") {
      throw new ProposalStateConflictError();
    }

    const currency = patch.currency ?? current.currency;
    const parsedCurrency = proposalCurrencySchema.safeParse(currency);
    if (!parsedCurrency.success) {
      throw new z.ZodError([
        {
          code: "custom",
          path: ["currency"],
          message: "Unsupported currency.",
        },
      ]);
    }
    if (
      patch.currency !== undefined &&
      patch.currency !== current.currency &&
      (!hasOwn(patch, "basePrice") ||
        !hasOwn(patch, "addOns") ||
        !hasOwn(patch, "maintenancePlans"))
    ) {
      throw new z.ZodError([
        {
          code: "custom",
          path: ["currency"],
          message:
            "Changing currency requires basePrice, addOns, and maintenancePlans to be supplied together.",
        },
      ]);
    }

    const data: Prisma.ProposalUpdateManyMutationInput = {};
    if (patch.title !== undefined) data.title = patch.title;
    if (patch.clientName !== undefined) data.clientName = patch.clientName;
    if (patch.clientEmail !== undefined) data.clientEmail = patch.clientEmail;
    if (patch.clientCompany !== undefined) {
      data.clientCompany = patch.clientCompany;
    }
    if (patch.sellerCompany !== undefined) {
      data.sellerCompany = patch.sellerCompany;
    }
    if (patch.description !== undefined) data.description = patch.description;
    if (patch.currency !== undefined) data.currency = patch.currency;
    if (patch.basePrice !== undefined) {
      data.basePrice = toMinorUnitsForPatch(
        patch.basePrice,
        parsedCurrency.data,
        ["basePrice"],
      );
    }
    if (patch.scope !== undefined) {
      data.scope = patch.scope as Prisma.InputJsonArray;
    }
    if (patch.addOns !== undefined) {
      data.addOns = patch.addOns.map((item, index) =>
        addOnData(item, parsedCurrency.data, index),
      ) as Prisma.InputJsonArray;
    }
    if (patch.maintenancePlans !== undefined) {
      data.maintenancePlans = patch.maintenancePlans.map((item, index) =>
        maintenancePlanData(item, parsedCurrency.data, index),
      ) as Prisma.InputJsonArray;
    }
    if (patch.milestones !== undefined) {
      data.milestones = patch.milestones.map(
        milestoneData,
      ) as Prisma.InputJsonArray;
    }
    if (patch.estimatedDuration !== undefined) {
      data.estimatedDuration = patch.estimatedDuration;
    }
    if (patch.terms !== undefined) data.terms = patch.terms;
    if (patch.expiresAt !== undefined) {
      data.expiresAt = patch.expiresAt ? new Date(patch.expiresAt) : null;
    }
    data.updatedAt = new Date(
      Math.max(Date.now(), current.updatedAt.getTime() + 1),
    );

    const updated = await transaction.proposal.updateMany({
      where: {
        id,
        userId,
        status: "DRAFT",
        updatedAt: current.updatedAt,
      },
      data,
    });
    if (updated.count !== 1) {
      throw new ProposalStateConflictError();
    }
    await transaction.proposalActivity.create({
      data: { proposalId: id, eventType: "UPDATED" },
    });
  });

  const updatedProposal = await prisma.proposal.findFirst({
    where: { id, userId },
  });
  if (!updatedProposal) {
    throw new ProposalNotFoundError();
  }
  return updatedProposal;
}

function readScope(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readMilestones(value: unknown) {
  if (!Array.isArray(value)) {
    throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
  }
  return value.map((entry) => {
    if (!isRecord(entry) || typeof entry.name !== "string") {
      throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
    }
    return {
      name: entry.name,
      ...(typeof entry.description === "string"
        ? { description: entry.description }
        : {}),
      ...(typeof entry.dueInDays === "number"
        ? { dueInDays: entry.dueInDays }
        : {}),
    };
  });
}

function getPublishMissingFields(proposal: {
  clientName: string | null;
  clientCompany: string | null;
  sellerCompany: string | null;
  description: string | null;
  terms: string | null;
  currency: string;
  basePrice: number;
  scope: Prisma.JsonValue;
  expiresAt: Date | null;
}, now: Date) {
  const missing: string[] = [];
  if (!proposal.clientName?.trim() && !proposal.clientCompany?.trim()) {
    missing.push("clientName or clientCompany");
  }
  if (!proposal.sellerCompany?.trim()) missing.push("sellerCompany");
  if (!proposal.description?.trim()) missing.push("description");
  if (!proposal.terms?.trim()) missing.push("terms");
  if (
    !Array.isArray(proposal.scope) ||
    proposal.scope.length === 0 ||
    !proposal.scope.every(
      (item) => typeof item === "string" && item.trim().length > 0,
    )
  ) {
    missing.push("scope");
  }
  if (proposal.basePrice <= 0) missing.push("basePrice");
  if (!proposalCurrencySchema.safeParse(proposal.currency).success) {
    missing.push("currency");
  }
  if (proposal.expiresAt && proposal.expiresAt <= now) {
    missing.push("future expiresAt");
  }
  return missing;
}

export async function publishProposal(userId: string, proposalId: string) {
  const id = proposalIdSchema.parse(proposalId);
  const publishedAt = new Date();

  await prisma.$transaction(async (transaction) => {
    const proposal = await transaction.proposal.findFirst({
      where: { id, userId },
    });
    if (!proposal) {
      throw new ProposalNotFoundError();
    }
    if (proposal.status !== "DRAFT") {
      throw new ProposalStateConflictError();
    }

    const missingFields = getPublishMissingFields(proposal, publishedAt);
    if (missingFields.length) {
      throw new ProposalNotPublishableError(missingFields);
    }
    calculateProposalPricing(proposal, { addOnIds: [] });
    readProposalAddOns(proposal.addOns);
    readProposalMaintenancePlans(proposal.maintenancePlans);
    readMilestones(proposal.milestones);

    const updated = await transaction.proposal.updateMany({
      where: {
        id,
        userId,
        status: "DRAFT",
        updatedAt: proposal.updatedAt,
      },
      data: {
        status: "PUBLISHED",
        publishedAt,
        updatedAt: new Date(
          Math.max(publishedAt.getTime(), proposal.updatedAt.getTime() + 1),
        ),
      },
    });
    if (updated.count !== 1) {
      throw new ProposalStateConflictError();
    }
    await transaction.proposalActivity.create({
      data: { proposalId: id, eventType: "PUBLISHED" },
    });
  });

  const proposal = await prisma.proposal.findFirst({
    where: { id, userId },
    select: { id: true, slug: true, status: true, publishedAt: true },
  });
  if (!proposal) {
    throw new ProposalNotFoundError();
  }
  return {
    ...proposal,
    publicUrl: new URL(`/p/${encodeURIComponent(proposal.slug)}`, appOrigin)
      .toString(),
  };
}

function publicProposalData(proposal: {
  title: string;
  clientName: string | null;
  clientCompany: string | null;
  sellerCompany: string | null;
  description: string | null;
  currency: string;
  basePrice: number;
  scope: Prisma.JsonValue;
  addOns: Prisma.JsonValue;
  maintenancePlans: Prisma.JsonValue;
  milestones: Prisma.JsonValue;
  estimatedDuration: string | null;
  terms: string | null;
  expiresAt: Date | null;
  publishedAt: Date | null;
  status: "PUBLISHED" | "ACCEPTED" | "DRAFT" | "EXPIRED";
  response: {
    acceptedAt: Date;
    selectedAddOns: Prisma.JsonValue;
    selectedPlan: Prisma.JsonValue | null;
    finalPrice: number;
    recurringPrice: number;
  } | null;
}): PublicProposal {
  if (proposal.status !== "PUBLISHED" && proposal.status !== "ACCEPTED") {
    throw new ProposalNotFoundError();
  }
  const currency = proposalCurrencySchema.safeParse(proposal.currency);
  if (!currency.success) {
    throw new ProposalPricingError("INVALID_PROPOSAL_PRICING");
  }
  return {
    status: proposal.status,
    title: proposal.title,
    clientName: proposal.clientName,
    clientCompany: proposal.clientCompany,
    sellerCompany: proposal.sellerCompany,
    description: proposal.description,
    currency: currency.data,
    basePriceMinorUnits: proposal.basePrice,
    scope: readScope(proposal.scope),
    addOns: readProposalAddOns(proposal.addOns),
    maintenancePlans: readProposalMaintenancePlans(
      proposal.maintenancePlans,
    ),
    milestones: readMilestones(proposal.milestones),
    estimatedDuration: proposal.estimatedDuration,
    terms: proposal.terms,
    expiresAt: proposal.expiresAt?.toISOString() ?? null,
    publishedAt: proposal.publishedAt?.toISOString() ?? null,
    acceptedAt: proposal.response?.acceptedAt.toISOString() ?? null,
    acceptance: proposal.response
      ? {
          selectedAddOns: readProposalAddOns(
            proposal.response.selectedAddOns,
          ),
          selectedMaintenancePlan: proposal.response.selectedPlan
            ? readProposalMaintenancePlans([
                proposal.response.selectedPlan,
              ])[0]
            : null,
          oneTimeTotalMinorUnits: proposal.response.finalPrice,
          recurringTotalMinorUnits: proposal.response.recurringPrice,
        }
      : null,
  };
}

async function expirePublishedProposal(proposalId: string, now: Date) {
  await prisma.proposal.updateMany({
    where: {
      id: proposalId,
      status: "PUBLISHED",
      expiresAt: { lte: now },
    },
    data: { status: "EXPIRED" },
  });
}

export async function getPublicProposal(slug: string) {
  const parsedSlug = slugSchema.parse(slug);
  const proposal = await prisma.proposal.findUnique({
    where: { slug: parsedSlug },
    include: {
      response: {
        select: {
          acceptedAt: true,
          selectedAddOns: true,
          selectedPlan: true,
          finalPrice: true,
          recurringPrice: true,
        },
      },
    },
  });
  if (!proposal || proposal.status === "DRAFT") {
    throw new ProposalNotFoundError();
  }
  if (proposal.status === "EXPIRED") {
    throw new ProposalExpiredError();
  }
  const now = new Date();
  if (
    proposal.status === "PUBLISHED" &&
    proposal.expiresAt &&
    proposal.expiresAt <= now
  ) {
    await expirePublishedProposal(proposal.id, now);
    throw new ProposalExpiredError();
  }
  if (proposal.status !== "PUBLISHED" && proposal.status !== "ACCEPTED") {
    throw new ProposalNotFoundError();
  }
  return publicProposalData(proposal);
}

export async function recordProposalView(slug: string) {
  const parsedSlug = slugSchema.parse(slug);
  const proposal = await prisma.proposal.findUnique({
    where: { slug: parsedSlug },
    select: { id: true, status: true, expiresAt: true },
  });
  if (!proposal || proposal.status !== "PUBLISHED") {
    return false;
  }
  const now = new Date();
  if (proposal.expiresAt && proposal.expiresAt <= now) {
    await expirePublishedProposal(proposal.id, now);
    return false;
  }
  await prisma.proposalActivity.create({
    data: { proposalId: proposal.id, eventType: "VIEWED" },
  });
  return true;
}

function acceptanceSnapshot(
  proposal: {
    title: string;
    clientName: string | null;
    clientEmail: string | null;
    clientCompany: string | null;
    sellerCompany: string | null;
    description: string | null;
    currency: string;
    basePrice: number;
    scope: Prisma.JsonValue;
    milestones: Prisma.JsonValue;
    estimatedDuration: string | null;
    terms: string | null;
  },
  pricing: ReturnType<typeof calculateProposalPricing>,
  customer: { name: string; email: string },
  acceptedAt: Date,
) {
  return {
    version: 1,
    proposal: {
      title: proposal.title,
      clientName: proposal.clientName,
      clientEmail: proposal.clientEmail,
      clientCompany: proposal.clientCompany,
      sellerCompany: proposal.sellerCompany,
      description: proposal.description,
      scope: readScope(proposal.scope),
      milestones: readMilestones(proposal.milestones),
      estimatedDuration: proposal.estimatedDuration,
      terms: proposal.terms,
    },
    pricing: {
      currency: pricing.currency,
      basePriceMinorUnits: pricing.basePriceMinorUnits,
      selectedAddOns: pricing.selectedAddOns,
      selectedMaintenancePlan: pricing.selectedMaintenancePlan,
      oneTimeTotalMinorUnits: pricing.oneTimeTotalMinorUnits,
      recurringTotalMinorUnits: pricing.recurringTotalMinorUnits,
    },
    customer,
    acceptedAt: acceptedAt.toISOString(),
  };
}

export async function acceptProposal(slug: string, input: unknown) {
  const parsedSlug = slugSchema.parse(slug);
  const acceptance = acceptProposalInputSchema.parse(input);
  const proposal = await prisma.proposal.findUnique({
    where: { slug: parsedSlug },
  });
  if (!proposal || proposal.status === "DRAFT") {
    throw new ProposalNotFoundError();
  }
  if (proposal.status === "ACCEPTED") {
    throw new ProposalAlreadyAcceptedError();
  }
  if (proposal.status === "EXPIRED") {
    throw new ProposalExpiredError();
  }

  const acceptedAt = new Date();
  if (proposal.expiresAt && proposal.expiresAt <= acceptedAt) {
    await expirePublishedProposal(proposal.id, acceptedAt);
    throw new ProposalExpiredError();
  }
  const pricing = calculateProposalPricing(proposal, {
    addOnIds: acceptance.selectedAddOnIds,
    maintenancePlanId: acceptance.maintenancePlanId,
  });
  const customer = {
    name: acceptance.customerName,
    email: acceptance.customerEmail.toLowerCase(),
  };
  const snapshot = acceptanceSnapshot(
    proposal,
    pricing,
    customer,
    acceptedAt,
  );

  try {
    await prisma.$transaction(async (transaction) => {
      const changed = await transaction.proposal.updateMany({
        where: {
          id: proposal.id,
          status: "PUBLISHED",
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: acceptedAt } },
          ],
        },
        data: { status: "ACCEPTED" },
      });
      if (changed.count !== 1) {
        const latest = await transaction.proposal.findUnique({
          where: { id: proposal.id },
          select: { status: true, expiresAt: true },
        });
        if (latest?.status === "ACCEPTED") {
          throw new ProposalAlreadyAcceptedError();
        }
        if (
          latest?.status === "EXPIRED" ||
          (latest?.expiresAt && latest.expiresAt <= acceptedAt)
        ) {
          throw new ProposalExpiredError();
        }
        throw new ProposalStateConflictError();
      }

      await transaction.proposalResponse.create({
        data: {
          proposalId: proposal.id,
          customerName: customer.name,
          customerEmail: customer.email,
          selectedAddOns: pricing.selectedAddOns as Prisma.InputJsonArray,
          selectedPlan: pricing.selectedMaintenancePlan
            ? (pricing.selectedMaintenancePlan as Prisma.InputJsonObject)
            : Prisma.JsonNull,
          finalPrice: pricing.oneTimeTotalMinorUnits,
          recurringPrice: pricing.recurringTotalMinorUnits,
          acceptedSnapshot: snapshot as Prisma.InputJsonObject,
          acceptedAt,
        },
      });
      await transaction.proposalActivity.create({
        data: { proposalId: proposal.id, eventType: "ACCEPTED" },
      });
    });
  } catch (error) {
    if (error instanceof ProposalExpiredError) {
      await expirePublishedProposal(proposal.id, acceptedAt);
    }
    throw error;
  }

  return {
    status: "ACCEPTED" as const,
    acceptedAt: acceptedAt.toISOString(),
    pricing,
  };
}
