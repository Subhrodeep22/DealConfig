import { randomBytes, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  currencyFractionDigits,
  proposalCurrencySchema,
  proposalStatusSchema,
  supportedCurrencies,
  type ProposalCurrency,
} from "@/lib/services/proposal-currency";

export {
  currencyFractionDigits,
  proposalCurrencySchema,
  proposalStatusSchema,
  supportedCurrencies,
};
export type { ProposalCurrency };

const statusSchema = proposalStatusSchema;

const maxMinorUnits = BigInt(2_147_483_647);
const decimalAmountSchema = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^(?:0|[1-9]\d*)(?:\.\d+)?$/, "Enter a non-negative decimal amount.");

const addOnSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(1000).optional(),
    price: decimalAmountSchema.describe(
      "One-time add-on price as a decimal string in major currency units.",
    ),
  })
  .strict();

const maintenancePlanSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(1000).optional(),
    recurringPrice: decimalAmountSchema.describe(
      "Recurring amount as a decimal string in major currency units.",
    ),
    billingPeriod: z.enum(["MONTHLY", "YEARLY"]),
  })
  .strict();

const milestoneSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    description: z.string().trim().max(1000).optional(),
    dueInDays: z.number().int().min(1).max(3650).optional(),
  })
  .strict();

const proposalInputShape = {
    title: z.string().trim().min(1).max(160).describe("Proposal title."),
    clientName: z.string().trim().max(120).optional(),
    clientCompany: z.string().trim().max(160).optional(),
    clientEmail: z.email().max(254).optional(),
    sellerCompany: z.string().trim().max(160).optional(),
    description: z.string().trim().max(8000).optional(),
    currency: proposalCurrencySchema.describe(
      "ISO 4217 currency code. Supported: AED, AUD, BHD, CAD, EUR, GBP, INR, JPY, KWD, SGD, USD.",
    ),
    basePrice: decimalAmountSchema.describe(
      "One-time base project price as a decimal string in major currency units. Example: INR \"1000.00\" means ₹1,000.00, not 100000 paise.",
    ),
    scope: z.array(z.string().trim().min(1).max(500)).max(100),
    addOns: z.array(addOnSchema).max(50),
    maintenancePlans: z.array(maintenancePlanSchema).max(20),
    milestones: z.array(milestoneSchema).max(50),
    estimatedDuration: z.string().trim().max(100).optional(),
    terms: z.string().trim().max(5000).optional(),
    expiresAt: z.iso.datetime().optional(),
  };

const proposalInputObjectSchema = z.object(proposalInputShape).strict();
const createProposalObjectSchema = proposalInputObjectSchema
  .extend({
    scope: proposalInputShape.scope.default([]),
    addOns: proposalInputShape.addOns.default([]),
    maintenancePlans: proposalInputShape.maintenancePlans.default([]),
    milestones: proposalInputShape.milestones.default([]),
  })
  .strict();

export const createProposalInputSchema =
  createProposalObjectSchema.superRefine((input, ctx) => {
    const amounts = [
      { path: ["basePrice"], value: input.basePrice },
      ...input.addOns.map((addOn, index) => ({
        path: ["addOns", index, "price"],
        value: addOn.price,
      })),
      ...input.maintenancePlans.map((plan, index) => ({
        path: ["maintenancePlans", index, "recurringPrice"],
        value: plan.recurringPrice,
      })),
    ];

    for (const amount of amounts) {
      try {
        toMinorUnits(amount.value, input.currency);
      } catch (error) {
        ctx.addIssue({
          code: "custom",
          path: amount.path,
          message:
            error instanceof Error ? error.message : "Invalid monetary amount.",
        });
      }
    }
  });

export const updateProposalInputSchema = proposalInputObjectSchema
  .partial()
  .strict()
  .superRefine((input, ctx) => {
    if (Object.keys(input).length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "At least one proposal field must be provided.",
      });
    }
  });

export const listProposalsInputSchema = z
  .object({
    limit: z.number().int().min(1).max(100).default(20),
    status: statusSchema.optional(),
  })
  .strict();

export function toMinorUnits(amount: string, currency: ProposalCurrency): number {
  const parsedAmount = decimalAmountSchema.safeParse(amount);
  if (!parsedAmount.success) {
    throw new Error("Enter a non-negative decimal amount.");
  }
  const [whole, fraction = ""] = parsedAmount.data.split(".");
  const digits = currencyFractionDigits[currency];

  if (fraction.length > digits) {
    throw new Error(
      `${currency} amounts support at most ${digits} decimal places.`,
    );
  }

  const minor = BigInt(whole) * BigInt(10) ** BigInt(digits) +
    BigInt(fraction.padEnd(digits, "0") || "0");

  if (minor > maxMinorUnits) {
    throw new Error("Amount exceeds the supported maximum.");
  }

  return Number(minor);
}

export class ProposalNotFoundError extends Error {
  constructor() {
    super("Proposal not found.");
    this.name = "ProposalNotFoundError";
  }
}

export async function createProposal(userId: string, input: unknown) {
  const proposal = createProposalInputSchema.parse(input);
  const basePrice = toMinorUnits(proposal.basePrice, proposal.currency);
  const addOns = proposal.addOns.map((addOn) => ({
    id: randomUUID(),
    name: addOn.name,
    ...(addOn.description ? { description: addOn.description } : {}),
    priceMinorUnits: toMinorUnits(addOn.price, proposal.currency),
  }));
  const maintenancePlans = proposal.maintenancePlans.map((plan) => ({
    id: randomUUID(),
    name: plan.name,
    ...(plan.description ? { description: plan.description } : {}),
    recurringPriceMinorUnits: toMinorUnits(
      plan.recurringPrice,
      proposal.currency,
    ),
    billingPeriod: plan.billingPeriod,
  }));
  const milestones = proposal.milestones.map((milestone) => ({
    name: milestone.name,
    ...(milestone.description ? { description: milestone.description } : {}),
    ...(milestone.dueInDays !== undefined
      ? { dueInDays: milestone.dueInDays }
      : {}),
  }));
  const slug = randomBytes(24).toString("base64url");

  return prisma.$transaction(async (transaction) => {
    const created = await transaction.proposal.create({
      data: {
        userId,
        slug,
        title: proposal.title,
        clientName: proposal.clientName,
        clientEmail: proposal.clientEmail,
        clientCompany: proposal.clientCompany,
        sellerCompany: proposal.sellerCompany,
        description: proposal.description,
        currency: proposal.currency,
        basePrice,
        scope: proposal.scope as Prisma.InputJsonArray,
        addOns: addOns as Prisma.InputJsonArray,
        maintenancePlans: maintenancePlans as Prisma.InputJsonArray,
        milestones: milestones as Prisma.InputJsonArray,
        estimatedDuration: proposal.estimatedDuration,
        terms: proposal.terms,
        expiresAt: proposal.expiresAt ? new Date(proposal.expiresAt) : null,
        status: "DRAFT",
      },
    });

    await transaction.proposalActivity.create({
      data: {
        proposalId: created.id,
        eventType: "CREATED",
      },
    });

    return created;
  });
}

export async function listProposals(userId: string, input: unknown = {}) {
  const query = listProposalsInputSchema.parse(input);

  return prisma.proposal.findMany({
    where: {
      userId,
      ...(query.status ? { status: query.status } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: query.limit,
    select: {
      id: true,
      title: true,
      clientName: true,
      clientCompany: true,
      currency: true,
      basePrice: true,
      status: true,
      createdAt: true,
    },
  });
}

export async function getProposal(userId: string, proposalId: string) {
  const id = z.string().trim().min(1).max(128).parse(proposalId);
  const proposal = await prisma.proposal.findFirst({
    where: { id, userId },
    select: {
      id: true,
      slug: true,
      title: true,
      clientName: true,
      clientEmail: true,
      clientCompany: true,
      sellerCompany: true,
      description: true,
      currency: true,
      basePrice: true,
      scope: true,
      addOns: true,
      maintenancePlans: true,
      milestones: true,
      estimatedDuration: true,
      terms: true,
      status: true,
      expiresAt: true,
      publishedAt: true,
      createdAt: true,
      updatedAt: true,
      response: {
        select: {
          customerName: true,
          customerEmail: true,
          selectedAddOns: true,
          selectedPlan: true,
          finalPrice: true,
          recurringPrice: true,
          acceptedSnapshot: true,
          acceptedAt: true,
        },
      },
    },
  });

  if (!proposal) {
    throw new ProposalNotFoundError();
  }

  return proposal;
}
