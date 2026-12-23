import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findFirst: vi.fn(),
  findUnique: vi.fn(),
  updateMany: vi.fn(),
  activityCreate: vi.fn(),
  responseCreate: vi.fn(),
}));

vi.mock("../src/lib/prisma", () => ({
  prisma: {
    $transaction: mocks.transaction,
    proposal: {
      findFirst: mocks.findFirst,
      findUnique: mocks.findUnique,
      updateMany: mocks.updateMany,
    },
    proposalActivity: { create: mocks.activityCreate },
    proposalResponse: { create: mocks.responseCreate },
  },
}));

vi.mock("../src/lib/mcp/config", () => ({
  appOrigin: "https://dealconfig.example",
}));

import {
  acceptProposal,
  getPublicProposal,
  ProposalAlreadyAcceptedError,
  ProposalExpiredError,
  ProposalNotPublishableError,
  ProposalStateConflictError,
  publishProposal,
  updateProposal,
} from "../src/lib/services/proposal-lifecycle";
import { ProposalNotFoundError } from "../src/lib/services/proposals";

const draft = {
  id: "proposal-1",
  userId: "seller-1",
  slug: "secure-proposal-slug-0123456789",
  title: "Website project",
  clientName: "Ada Lovelace",
  clientEmail: "ada@example.test",
  clientCompany: "Analytical Engines",
  sellerCompany: "DealConfig Studio",
  description: "Design and build the client website.",
  currency: "USD",
  basePrice: 10000,
  scope: ["Design", "Implementation"],
  addOns: [
    { id: "analytics", name: "Analytics", priceMinorUnits: 2500 },
  ],
  maintenancePlans: [
    {
      id: "support",
      name: "Support",
      recurringPriceMinorUnits: 3200,
      billingPeriod: "MONTHLY",
    },
  ],
  milestones: [{ name: "Launch", dueInDays: 60 }],
  estimatedDuration: "8 weeks",
  terms: "Payment is due on completion.",
  status: "DRAFT",
  expiresAt: null,
  publishedAt: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const published = { ...draft, status: "PUBLISHED", publishedAt: new Date() };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.transaction.mockImplementation(
    async (callback: (transaction: unknown) => Promise<unknown>) =>
      callback({
        proposal: {
          findFirst: mocks.findFirst,
          findUnique: mocks.findUnique,
          updateMany: mocks.updateMany,
        },
        proposalActivity: { create: mocks.activityCreate },
        proposalResponse: { create: mocks.responseCreate },
      }),
  );
  mocks.updateMany.mockResolvedValue({ count: 1 });
  mocks.activityCreate.mockResolvedValue({});
  mocks.responseCreate.mockResolvedValue({});
});

describe("proposal lifecycle services", () => {
  it("updates only an owned draft and records activity atomically", async () => {
    mocks.findFirst.mockResolvedValue(draft);

    await updateProposal("seller-1", draft.id, { title: "Updated title" });

    expect(mocks.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: draft.id,
          userId: "seller-1",
          status: "DRAFT",
          updatedAt: draft.updatedAt,
        },
        data: expect.objectContaining({
          title: "Updated title",
          updatedAt: expect.any(Date),
        }),
      }),
    );
    expect(mocks.activityCreate).toHaveBeenCalledWith({
      data: { proposalId: draft.id, eventType: "UPDATED" },
    });
  });

  it("hides another seller's proposal and rejects edits to published proposals", async () => {
    mocks.findFirst.mockResolvedValueOnce(null);
    await expect(
      updateProposal("other-seller", draft.id, { title: "Changed" }),
    ).rejects.toBeInstanceOf(ProposalNotFoundError);

    mocks.findFirst.mockResolvedValueOnce(published);
    await expect(
      updateProposal("seller-1", draft.id, { title: "Changed" }),
    ).rejects.toBeInstanceOf(ProposalStateConflictError);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("rejects an empty patch and invalid currency precision before writing", async () => {
    await expect(updateProposal("seller-1", draft.id, {})).rejects.toThrow();
    mocks.findFirst.mockResolvedValue(draft);
    await expect(
      updateProposal("seller-1", draft.id, { basePrice: "2.123" }),
    ).rejects.toThrow("USD amounts support at most 2 decimal places.");
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("requires complete price fields when changing currency", async () => {
    mocks.findFirst.mockResolvedValue(draft);

    await expect(
      updateProposal("seller-1", draft.id, {
        currency: "JPY",
        basePrice: "100",
      }),
    ).rejects.toThrow("Changing currency requires basePrice");
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("uses an optimistic version check to prevent a stale draft update", async () => {
    mocks.findFirst.mockResolvedValue(draft);
    mocks.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      updateProposal("seller-1", draft.id, { title: "Stale edit" }),
    ).rejects.toBeInstanceOf(ProposalStateConflictError);
    expect(mocks.activityCreate).not.toHaveBeenCalled();
  });

  it("publishes a complete draft with a configured-origin public URL", async () => {
    mocks.findFirst
      .mockResolvedValueOnce(draft)
      .mockResolvedValueOnce({
        id: draft.id,
        slug: draft.slug,
        status: "PUBLISHED",
        publishedAt: new Date("2026-02-01T00:00:00.000Z"),
      });

    const result = await publishProposal("seller-1", draft.id);

    expect(result.publicUrl).toBe(
      `https://dealconfig.example/p/${draft.slug}`,
    );
    expect(mocks.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: draft.id,
          userId: "seller-1",
          status: "DRAFT",
          updatedAt: draft.updatedAt,
        },
        data: expect.objectContaining({ status: "PUBLISHED" }),
      }),
    );
    expect(mocks.activityCreate).toHaveBeenCalledWith({
      data: { proposalId: draft.id, eventType: "PUBLISHED" },
    });
  });

  it("rejects publishing when commercial terms are missing", async () => {
    mocks.findFirst.mockResolvedValue({ ...draft, terms: "" });

    await expect(publishProposal("seller-1", draft.id)).rejects.toBeInstanceOf(
      ProposalNotPublishableError,
    );
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("does not publish after a concurrent draft edit", async () => {
    mocks.findFirst.mockResolvedValue(draft);
    mocks.updateMany.mockResolvedValue({ count: 0 });

    await expect(publishProposal("seller-1", draft.id)).rejects.toBeInstanceOf(
      ProposalStateConflictError,
    );
    expect(mocks.activityCreate).not.toHaveBeenCalled();
  });

  it("does not reveal draft proposals through public retrieval", async () => {
    mocks.findUnique.mockResolvedValue(draft);

    await expect(getPublicProposal(draft.slug)).rejects.toBeInstanceOf(
      ProposalNotFoundError,
    );
  });

  it("persists authoritative totals, an immutable snapshot, and activity atomically", async () => {
    mocks.findUnique.mockResolvedValue(published);

    const result = await acceptProposal(draft.slug, {
      customerName: "Grace Hopper",
      customerEmail: "GRACE@example.test",
      selectedAddOnIds: ["analytics"],
      maintenancePlanId: "support",
    });

    expect(result.pricing).toMatchObject({
      oneTimeTotalMinorUnits: 12500,
      recurringTotalMinorUnits: 3200,
    });
    expect(mocks.responseCreate).toHaveBeenCalledOnce();
    const responseData = mocks.responseCreate.mock.calls[0][0].data;
    expect(responseData.finalPrice).toBe(12500);
    expect(responseData.recurringPrice).toBe(3200);
    expect(responseData.customerEmail).toBe("grace@example.test");
    expect(responseData.acceptedSnapshot).toMatchObject({
      proposal: { title: draft.title, terms: draft.terms },
      pricing: {
        oneTimeTotalMinorUnits: 12500,
        recurringTotalMinorUnits: 3200,
      },
      customer: { name: "Grace Hopper", email: "grace@example.test" },
    });
    expect(mocks.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: "PUBLISHED" }),
        data: { status: "ACCEPTED" },
      }),
    );
    expect(mocks.activityCreate).toHaveBeenCalledWith({
      data: { proposalId: draft.id, eventType: "ACCEPTED" },
    });
  });

  it("rejects expired and duplicate acceptance attempts", async () => {
    mocks.findUnique.mockResolvedValueOnce({
      ...published,
      expiresAt: new Date("2020-01-01T00:00:00.000Z"),
    });
    await expect(
      acceptProposal(draft.slug, {
        customerName: "Grace Hopper",
        customerEmail: "grace@example.test",
      }),
    ).rejects.toBeInstanceOf(ProposalExpiredError);

    mocks.findUnique.mockResolvedValueOnce({
      ...published,
      status: "ACCEPTED",
    });
    await expect(
      acceptProposal(draft.slug, {
        customerName: "Grace Hopper",
        customerEmail: "grace@example.test",
      }),
    ).rejects.toBeInstanceOf(ProposalAlreadyAcceptedError);
  });

  it("rejects a concurrent acceptance after the conditional state update loses", async () => {
    mocks.findUnique
      .mockResolvedValueOnce(published)
      .mockResolvedValueOnce({ ...published, status: "ACCEPTED" });
    mocks.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      acceptProposal(draft.slug, {
        customerName: "Grace Hopper",
        customerEmail: "grace@example.test",
      }),
    ).rejects.toBeInstanceOf(ProposalAlreadyAcceptedError);
    expect(mocks.responseCreate).not.toHaveBeenCalled();
  });

  it("returns accepted public data without proposal IDs or customer email", async () => {
    mocks.findUnique.mockResolvedValue({
      ...published,
      status: "ACCEPTED",
      response: {
        acceptedAt: new Date("2026-02-01T00:00:00.000Z"),
        selectedAddOns: [
          { id: "analytics", name: "Analytics", priceMinorUnits: 2500 },
        ],
        selectedPlan: {
          id: "support",
          name: "Support",
          recurringPriceMinorUnits: 3200,
          billingPeriod: "MONTHLY",
        },
        finalPrice: 12500,
        recurringPrice: 3200,
      },
    });

    const result = await getPublicProposal(draft.slug);

    expect(result.status).toBe("ACCEPTED");
    expect(result.acceptance).toMatchObject({
      oneTimeTotalMinorUnits: 12500,
      recurringTotalMinorUnits: 3200,
    });
    expect(result).not.toHaveProperty("id");
    expect(result).not.toHaveProperty("userId");
    expect(result).not.toHaveProperty("clientEmail");
  });
});
