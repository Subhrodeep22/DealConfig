import { McpServer } from "@modelcontextprotocol/server";
import { ZodError, z } from "zod";
import {
  createProposal,
  createProposalInputSchema,
  getProposal,
  listProposals,
  listProposalsInputSchema,
  ProposalNotFoundError,
  updateProposalInputSchema,
} from "@/lib/services/proposals";
import {
  ProposalAlreadyAcceptedError,
  ProposalExpiredError,
  ProposalNotPublishableError,
  ProposalStateConflictError,
  publishProposal,
  updateProposal,
} from "@/lib/services/proposal-lifecycle";
import { ProposalPricingError } from "@/lib/services/proposal-pricing";
import { appOrigin } from "@/lib/mcp/config";

function textError(
  code: string,
  message: string,
  details?: unknown,
) {
  return {
    isError: true as const,
    content: [{ type: "text" as const, text: message }],
    structuredContent: {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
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
    return textError(
      "INVALID_INPUT",
      `Invalid input: ${details}`,
      error.issues.map((issue) => ({
        path: issue.path.length ? issue.path.join(".") : "input",
        message: issue.message,
      })),
    );
  }
  if (error instanceof ProposalNotFoundError) {
    return textError("NOT_FOUND", "Proposal not found.");
  }
  if (error instanceof ProposalExpiredError) {
    return textError("EXPIRED", "This proposal has expired.");
  }
  if (error instanceof ProposalAlreadyAcceptedError) {
    return textError("ALREADY_ACCEPTED", "This proposal has already been accepted.");
  }
  if (error instanceof ProposalNotPublishableError) {
    return textError(
      "NOT_PUBLISHABLE",
      `Complete these fields before publishing: ${error.missingFields.join(", ")}.`,
      error.missingFields,
    );
  }
  if (error instanceof ProposalStateConflictError) {
    return textError("INVALID_STATE", error.message);
  }
  if (error instanceof ProposalPricingError) {
    if (error.code === "DUPLICATE_SELECTION") {
      return textError(
        "DUPLICATE_SELECTION",
        "Option selections must not contain duplicates.",
      );
    }
    if (error.code === "UNKNOWN_SELECTION") {
      return textError(
        "UNKNOWN_SELECTION",
        "One or more selected options are not available.",
      );
    }
    if (error.code === "AMOUNT_OVERFLOW") {
      return textError(
        "PRICE_LIMIT",
        "Selected prices exceed the supported total.",
      );
    }
  }

  console.error(`MCP tool ${toolName} failed.`, {
    errorType: error instanceof Error ? error.name : "UnknownError",
  });
  return textError(
    "INTERNAL_ERROR",
    "The request could not be completed. Please try again.",
  );
}

function serializeOwnedProposal(
  proposal: Awaited<ReturnType<typeof getProposal>>,
) {
  return {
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
    acceptance: proposal.response
      ? {
          customerName: proposal.response.customerName,
          customerEmail: proposal.response.customerEmail,
          selectedAddOns: proposal.response.selectedAddOns,
          selectedMaintenancePlan: proposal.response.selectedPlan,
          oneTimeTotalMinorUnits: proposal.response.finalPrice,
          recurringTotalMinorUnits: proposal.response.recurringPrice,
          acceptedSnapshot: proposal.response.acceptedSnapshot,
          acceptedAt: proposal.response.acceptedAt.toISOString(),
        }
      : null,
    expiresAt: proposal.expiresAt?.toISOString() ?? null,
    publishedAt: proposal.publishedAt?.toISOString() ?? null,
    createdAt: proposal.createdAt.toISOString(),
    updatedAt: proposal.updatedAt.toISOString(),
    ...(proposal.status === "DRAFT"
      ? {}
      : {
          publicUrl: new URL(
            `/p/${encodeURIComponent(proposal.slug)}`,
            appOrigin,
          ).toString(),
        }),
  };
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
        const result = serializeOwnedProposal(proposal);
        return {
          content: [{ type: "text", text: JSON.stringify(result) }],
          structuredContent: result,
        };
      } catch (error) {
        return handleToolError("get_proposal", error);
      }
    },
  );

  server.registerTool(
    "update_proposal",
    {
      title: "Update a draft proposal",
      description:
        "Update fields on a draft proposal owned by the authenticated seller. Published and accepted proposals are immutable. Amounts must be decimal strings in major currency units; one-time and recurring amounts remain separate. Changing currency requires basePrice, addOns, and maintenancePlans to be supplied together.",
      inputSchema: z
        .object({
          proposalId: z.string().trim().min(1).max(128),
          changes: updateProposalInputSchema,
        })
        .strict(),
    },
    async ({ proposalId, changes }) => {
      try {
        await updateProposal(userId, proposalId, changes);
        const proposal = await getProposal(userId, proposalId);
        const result = serializeOwnedProposal(proposal);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result),
            },
          ],
          structuredContent: result,
        };
      } catch (error) {
        return handleToolError("update_proposal", error);
      }
    },
  );

  server.registerTool(
    "publish_proposal",
    {
      title: "Publish a draft proposal",
      description:
        "Publish an owned draft proposal after its client, seller, project description, scope, positive base price, currency, and commercial terms are complete. Publishing makes it immutable and creates its public customer URL.",
      inputSchema: z
        .object({
          proposalId: z.string().trim().min(1).max(128).describe("Proposal ID."),
        })
        .strict(),
    },
    async ({ proposalId }) => {
      try {
        const proposal = await publishProposal(userId, proposalId);
        return {
          content: [
            {
              type: "text",
              text: `Published proposal "${proposal.id}". Customer URL: ${proposal.publicUrl}`,
            },
          ],
          structuredContent: {
            proposalId: proposal.id,
            status: proposal.status,
            publicUrl: proposal.publicUrl,
          },
        };
      } catch (error) {
        return handleToolError("publish_proposal", error);
      }
    },
  );

  return server;
}
