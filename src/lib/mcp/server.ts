import { McpServer } from "@modelcontextprotocol/server";
import { ZodError, z } from "zod";
import {
  createProposal,
  createProposalInputSchema,
  getProposal,
  listProposals,
  listProposalsInputSchema,
  ProposalNotFoundError,
} from "@/lib/services/proposals";
import { appOrigin } from "@/lib/mcp/config";

function textError(message: string) {
  return {
    isError: true as const,
    content: [{ type: "text" as const, text: message }],
  };
}

function handleToolError(toolName: string, error: unknown) {
  if (error instanceof ZodError) {
    const details = error.issues
      .map((issue) => {
        const path = issue.path.length ? issue.path.join(".") : "input";
        return `${path}: ${issue.message}`;
      })
      .join("; ");
    return textError(`Invalid input: ${details}`);
  }
  if (error instanceof ProposalNotFoundError) {
    return textError("Proposal not found.");
  }

  console.error(`MCP tool ${toolName} failed.`, {
    errorType: error instanceof Error ? error.name : "UnknownError",
  });
  return textError("The request could not be completed. Please try again.");
}

export function createProposalMcpServer(userId: string) {
  const server = new McpServer({
    name: "dealconfig",
    version: "1.0.0",
  });

  server.registerTool(
    "create_proposal",
    {
      title: "Create a commercial proposal",
      description:
        "Create a draft commercial proposal for the authenticated DealConfig seller. Prices must be decimal strings in major currency units (for example INR \"1000.00\" means ₹1,000.00, not paise). Base and add-on prices are one-time amounts; maintenance plan prices recur per MONTHLY or YEARLY billing period. Use the same supported ISO 4217 currency for every amount. Scope entries should be deliverables, and milestones should describe project stages.",
      inputSchema: createProposalInputSchema,
    },
    async (input) => {
      try {
        const proposal = await createProposal(userId, input);
        const dashboardUrl = new URL("/dashboard", appOrigin).toString();
        return {
          content: [
            {
              type: "text",
              text: `Created draft proposal "${proposal.title}" in ${proposal.currency}. Base price: ${proposal.basePrice} minor units. Manage it in your dashboard: ${dashboardUrl}`,
            },
          ],
          structuredContent: {
            proposalId: proposal.id,
            title: proposal.title,
            status: proposal.status,
            currency: proposal.currency,
            basePriceMinorUnits: proposal.basePrice,
            dashboardUrl,
          },
        };
      } catch (error) {
        return handleToolError("create_proposal", error);
      }
    },
  );

  server.registerTool(
    "list_proposals",
    {
      title: "List proposals",
      description:
        "List proposals owned by the authenticated DealConfig seller. Optionally filter by status and set a result limit from 1 to 100. Prices are returned as integer minor currency units.",
      inputSchema: listProposalsInputSchema,
    },
    async (input) => {
      try {
        const proposals = await listProposals(userId, input);
        const result = proposals.map((proposal) => ({
          id: proposal.id,
          title: proposal.title,
          clientName: proposal.clientName,
          clientCompany: proposal.clientCompany,
          status: proposal.status,
          currency: proposal.currency,
          basePriceMinorUnits: proposal.basePrice,
          createdAt: proposal.createdAt.toISOString(),
        }));
        return {
          content: [
            {
              type: "text",
              text:
                result.length === 0
                  ? "No proposals found for this account."
                  : JSON.stringify(result),
            },
          ],
          structuredContent: { proposals: result },
        };
      } catch (error) {
        return handleToolError("list_proposals", error);
      }
    },
  );

  server.registerTool(
    "get_proposal",
    {
      title: "Get proposal details",
      description:
        "Retrieve a proposal by its DealConfig proposal ID. Only proposals owned by the authenticated seller can be returned. Prices are integer minor currency units.",
      inputSchema: z
        .object({
          proposalId: z.string().trim().min(1).max(128).describe("Proposal ID."),
        })
        .strict(),
    },
    async ({ proposalId }) => {
      try {
        const proposal = await getProposal(userId, proposalId);
        const result = {
          id: proposal.id,
          slug: proposal.slug,
          title: proposal.title,
          clientName: proposal.clientName,
          clientEmail: proposal.clientEmail,
          clientCompany: proposal.clientCompany,
          sellerCompany: proposal.sellerCompany,
          description: proposal.description,
          currency: proposal.currency,
          basePriceMinorUnits: proposal.basePrice,
          scope: proposal.scope,
          addOns: proposal.addOns,
          maintenancePlans: proposal.maintenancePlans,
          milestones: proposal.milestones,
          estimatedDuration: proposal.estimatedDuration,
          terms: proposal.terms,
          status: proposal.status,
          expiresAt: proposal.expiresAt?.toISOString() ?? null,
          publishedAt: proposal.publishedAt?.toISOString() ?? null,
          createdAt: proposal.createdAt.toISOString(),
          updatedAt: proposal.updatedAt.toISOString(),
        };
        return {
          content: [{ type: "text", text: JSON.stringify(result) }],
          structuredContent: result,
        };
      } catch (error) {
        return handleToolError("get_proposal", error);
      }
    },
  );

  return server;
}
