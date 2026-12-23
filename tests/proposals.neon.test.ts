import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { createProposal, getProposal, listProposals } from "../src/lib/services/proposals";

const enabled = process.env.RUN_NEON_INTEGRATION_TESTS === "1";
const userId = `mcp-test-${randomUUID()}`;
const email = `${userId}@example.invalid`;

describe.runIf(enabled)("Neon proposal persistence", () => {
  beforeAll(async () => {
    await prisma.user.create({
      data: { id: userId, name: "Temporary MCP Integration Test", email },
    });
  });

  afterAll(async () => {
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
});
