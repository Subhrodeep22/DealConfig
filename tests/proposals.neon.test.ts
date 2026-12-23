import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/lib/prisma";
import {
  acceptProposal,
  getPublicProposal,
  ProposalAlreadyAcceptedError,
  ProposalExpiredError,
  publishProposal,
  updateProposal,
} from "../src/lib/services/proposal-lifecycle";
import {
  createProposal,
  getProposal,
  listProposals,
  ProposalNotFoundError,
} from "../src/lib/services/proposals";

const enabled = process.env.RUN_NEON_INTEGRATION_TESTS === "1";
const userId = `mcp-test-${randomUUID()}`;
const email = `${userId}@example.invalid`;
const proposalIds: string[] = [];

const completeProposal = {
  title: "Temporary lifecycle integration proposal",
  clientName: "Temporary Customer",
  clientCompany: "Temporary Test Company",
  sellerCompany: "Temporary Test Seller",
  description: "A temporary commercial integration test proposal.",
  currency: "USD",
  basePrice: "100.00",
  scope: ["One temporary integration deliverable"],
  addOns: [{ name: "Optional setup", price: "15.75" }],
  maintenancePlans: [
    {
      name: "Monthly support",
      recurringPrice: "25.00",
      billingPeriod: "MONTHLY",
    },
  ],
  terms: "Temporary test terms.",
};

vi.mock("../src/lib/mcp/config", () => ({
  appOrigin: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
}));

describe.runIf(enabled)("Neon proposal persistence", () => {
  beforeAll(async () => {
    await prisma.user.create({
      data: { id: userId, name: "Temporary MCP Integration Test", email },
    });
  });

  afterAll(async () => {
    if (proposalIds.length) {
      await prisma.proposalResponse.deleteMany({
        where: { proposalId: { in: proposalIds } },
      });
    }
    await prisma.proposal.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
  });

  it("persists an owned draft and activity record, then lists and retrieves it", async () => {
    const created = await createProposal(userId, {
      title: "Temporary MCP integration proposal",
      clientCompany: "Temporary test client",
      currency: "USD",
      basePrice: "123.45",
      scope: ["Temporary test deliverable"],
    });
    proposalIds.push(created.id);

    expect(created.status).toBe("DRAFT");
    expect(created.basePrice).toBe(12345);

    const [listed, retrieved, activityCount] = await Promise.all([
      listProposals(userId, { limit: 10 }),
      getProposal(userId, created.id),
      prisma.proposalActivity.count({ where: { proposalId: created.id } }),
    ]);

    expect(listed.map((proposal) => proposal.id)).toContain(created.id);
    expect(retrieved.id).toBe(created.id);
    expect(activityCount).toBe(1);
  });

  it("updates, publishes, serves, and accepts an immutable proposal snapshot", async () => {
    const publicProposalRoute = await import(
      "../src/app/api/public/[slug]/route"
    );
    const acceptanceRoute = await import(
      "../src/app/api/public/[slug]/accept/route"
    );
    const created = await createProposal(userId, completeProposal);
    proposalIds.push(created.id);

    await expect(getPublicProposal(created.slug)).rejects.toBeInstanceOf(
      ProposalNotFoundError,
    );
    await expect(
      updateProposal("another-seller", created.id, { title: "Unauthorized" }),
    ).rejects.toBeInstanceOf(ProposalNotFoundError);

    await updateProposal(userId, created.id, { title: "Updated lifecycle proposal" });
    const published = await publishProposal(userId, created.id);
    expect(published.status).toBe("PUBLISHED");
    expect(published.publicUrl).toContain(`/p/${created.slug}`);

    const publicResponse = await publicProposalRoute.GET(
      new Request(`http://localhost/api/public/${created.slug}`),
      { params: Promise.resolve({ slug: created.slug }) },
    );
    expect(publicResponse.status).toBe(200);
    const publicBody = await publicResponse.json();
    const publicProposal = publicBody.proposal as Awaited<
      ReturnType<typeof getPublicProposal>
    >;
    expect(publicProposal).toMatchObject({
      title: "Updated lifecycle proposal",
      status: "PUBLISHED",
      currency: "USD",
    });
    expect(publicProposal).not.toHaveProperty("id");
    expect(publicProposal).not.toHaveProperty("clientEmail");
    const addOnId = publicProposal.addOns[0].id;
    const maintenancePlanId = publicProposal.maintenancePlans[0].id;

    const forgedPricingResponse = await acceptanceRoute.POST(
      new Request(`http://localhost/api/public/${created.slug}/accept`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: "Temporary Acceptor",
          customerEmail: "ACCEPTOR@example.invalid",
          selectedAddOnIds: [addOnId],
          maintenancePlanId,
          oneTimeTotalMinorUnits: 1,
        }),
      }),
      { params: Promise.resolve({ slug: created.slug }) },
    );
    expect(forgedPricingResponse.status).toBe(400);

    const acceptanceResponse = await acceptanceRoute.POST(
      new Request(`http://localhost/api/public/${created.slug}/accept`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: "Temporary Acceptor",
          customerEmail: "ACCEPTOR@example.invalid",
          selectedAddOnIds: [addOnId],
          maintenancePlanId,
        }),
      }),
      { params: Promise.resolve({ slug: created.slug }) },
    );
    expect(acceptanceResponse.status).toBe(201);
    const accepted = await acceptanceResponse.json();
    expect(accepted.pricing).toMatchObject({
      oneTimeTotalMinorUnits: 11575,
      recurringTotalMinorUnits: 2500,
    });

    const [sellerProposal, publicAccepted] = await Promise.all([
      getProposal(userId, created.id),
      getPublicProposal(created.slug),
    ]);
    expect(sellerProposal.status).toBe("ACCEPTED");
    expect(sellerProposal.response?.customerEmail).toBe(
      "acceptor@example.invalid",
    );
    expect(sellerProposal.response?.acceptedSnapshot).toMatchObject({
      proposal: { terms: completeProposal.terms },
      pricing: {
        oneTimeTotalMinorUnits: 11575,
        recurringTotalMinorUnits: 2500,
      },
    });
    expect(publicAccepted.status).toBe("ACCEPTED");
    expect(publicAccepted.acceptance).toMatchObject({
      oneTimeTotalMinorUnits: 11575,
      recurringTotalMinorUnits: 2500,
    });

    await expect(
      updateProposal(userId, created.id, { title: "Attempted revision" }),
    ).rejects.toThrow();
    const duplicateResponse = await acceptanceRoute.POST(
      new Request(`http://localhost/api/public/${created.slug}/accept`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: "Second Acceptor",
          customerEmail: "second@example.invalid",
        }),
      }),
      { params: Promise.resolve({ slug: created.slug }) },
    );
    expect(duplicateResponse.status).toBe(409);
  });

  it("allows exactly one acceptance under concurrent requests", async () => {
    const created = await createProposal(userId, completeProposal);
    proposalIds.push(created.id);
    await publishProposal(userId, created.id);

    const input = {
      customerName: "Concurrent Acceptor",
      customerEmail: "concurrent@example.invalid",
    };
    const attempts = await Promise.allSettled([
      acceptProposal(created.slug, input),
      acceptProposal(created.slug, input),
    ]);

    expect(attempts.filter((attempt) => attempt.status === "fulfilled")).toHaveLength(1);
    expect(attempts.filter((attempt) => attempt.status === "rejected")).toHaveLength(1);
    const rejection = attempts.find(
      (attempt): attempt is PromiseRejectedResult =>
        attempt.status === "rejected",
    );
    expect(rejection?.reason).toBeInstanceOf(ProposalAlreadyAcceptedError);
    expect(await prisma.proposalResponse.count({ where: { proposalId: created.id } }))
      .toBe(1);
    expect(
      (await getPublicProposal(created.slug)).acceptance
        ?.selectedMaintenancePlan,
    ).toBeNull();
  });

  it("rejects expired public proposals and marks them expired", async () => {
    const created = await createProposal(userId, {
      ...completeProposal,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    proposalIds.push(created.id);
    await publishProposal(userId, created.id);
    await prisma.proposal.update({
      where: { id: created.id },
      data: { expiresAt: new Date("2020-01-01T00:00:00.000Z") },
    });

    await expect(getPublicProposal(created.slug)).rejects.toBeInstanceOf(
      ProposalExpiredError,
    );
    expect(
      (await prisma.proposal.findUnique({ where: { id: created.id } }))?.status,
    ).toBe("EXPIRED");
  });
});
