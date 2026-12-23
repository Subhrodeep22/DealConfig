import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  createProposal: vi.fn(),
  createActivity: vi.fn(),
  findMany: vi.fn(),
  findFirst: vi.fn(),
}));

vi.mock("../src/lib/prisma", () => ({
  prisma: {
    $transaction: mocks.transaction,
    proposal: {
      findMany: mocks.findMany,
      findFirst: mocks.findFirst,
    },
  },
}));
vi.mock("../src/lib/mcp/config", () => ({
  appOrigin: "http://localhost:3000",
  mcpResourceUrl: "http://localhost:3000/api/mcp",
}));

import {
  createProposal,
  createProposalInputSchema,
  getProposal,
  listProposals,
  ProposalNotFoundError,
  toMinorUnits,
} from "../src/lib/services/proposals";
import { createProposalMcpServer } from "../src/lib/mcp/server";

const validInput = {
  title: "Website redesign",
  clientCompany: "Example Client",
  currency: "INR",
  basePrice: "1000.00",
  scope: ["Discovery", "Design and implementation"],
  addOns: [{ name: "Analytics setup", price: "125.50" }],
  maintenancePlans: [
    { name: "Support", recurringPrice: "50.00", billingPeriod: "MONTHLY" },
  ],
  milestones: [{ name: "Launch", dueInDays: 60 }],
};

const transaction = {
  proposal: { create: mocks.createProposal },
  proposalActivity: { create: mocks.createActivity },
} as unknown as Prisma.TransactionClient;

describe("proposal service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.transaction.mockImplementation(
      async (
        callback: (tx: Prisma.TransactionClient) => Promise<unknown>,
      ) => callback(transaction),
    );
    mocks.createProposal.mockResolvedValue({
      id: "proposal-123",
      title: "Website redesign",
      currency: "INR",
      basePrice: 100000,
      status: "DRAFT",
      slug: "random-public-slug",
    });
  });

  it("validates currency precision and converts major units to minor units", () => {
    expect(toMinorUnits("1000.00", "INR")).toBe(100000);
    expect(toMinorUnits("125", "JPY")).toBe(125);
    expect(toMinorUnits("1.234", "BHD")).toBe(1234);
    expect(() => toMinorUnits("1.1", "JPY")).toThrow(
      "JPY amounts support at most 0 decimal places.",
    );
    expect(
      createProposalInputSchema.safeParse({
        ...validInput,
        currency: "XYZ",
      }).success,
    ).toBe(false);
    expect(
      createProposalInputSchema.safeParse({
        ...validInput,
        basePrice: "100.001",
      }).success,
    ).toBe(false);
  });

  it("creates a draft and its activity record atomically with integer prices", async () => {
    const result = await createProposal("seller-1", validInput);

    expect(result.status).toBe("DRAFT");
    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(mocks.createProposal).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "seller-1",
          status: "DRAFT",
          currency: "INR",
          basePrice: 100000,
        }),
      }),
    );
    const proposalData = mocks.createProposal.mock.calls[0][0].data;
    expect(proposalData.slug).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(proposalData.addOns[0].priceMinorUnits).toBe(12550);
    expect(proposalData.maintenancePlans[0].recurringPriceMinorUnits).toBe(
      5000,
    );
    expect(mocks.createActivity).toHaveBeenCalledWith({
      data: { proposalId: "proposal-123", eventType: "CREATED" },
    });
  });

  it("rejects invalid proposal input before any database write", async () => {
    await expect(
      createProposal("seller-1", { ...validInput, basePrice: "not-a-price" }),
    ).rejects.toThrow();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("lists only proposals owned by the authenticated seller", async () => {
    mocks.findMany.mockResolvedValue([]);

    await listProposals("seller-1", { limit: 10, status: "DRAFT" });

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "seller-1", status: "DRAFT" },
        take: 10,
      }),
    );
  });

  it("treats a proposal owned by another seller as not found", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await expect(getProposal("seller-1", "proposal-123")).rejects.toBeInstanceOf(
      ProposalNotFoundError,
    );
    expect(mocks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "proposal-123", userId: "seller-1" },
      }),
    );
  });

  it("discovers and invokes proposal tools through the official MCP client", async () => {
    const server = createProposalMcpServer("seller-1");
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "dealconfig-test-client", version: "1.0.0" });

    await server.connect(serverTransport);
    await client.connect(clientTransport);

    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual([
      "create_proposal",
      "list_proposals",
      "get_proposal",
    ]);

    const result = await client.callTool({
      name: "create_proposal",
      arguments: validInput,
    });
    expect(result.isError).not.toBe(true);
    expect(result.structuredContent).toEqual(
      expect.objectContaining({
        proposalId: "proposal-123",
        status: "DRAFT",
        basePriceMinorUnits: 100000,
      }),
    );

    await client.close();
    await server.close();
  });
});
