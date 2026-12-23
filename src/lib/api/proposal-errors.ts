import { ZodError } from "zod";
import {
  ProposalAlreadyAcceptedError,
  ProposalExpiredError,
  ProposalNotPublishableError,
  ProposalStateConflictError,
} from "@/lib/services/proposal-lifecycle";
import { ProposalPricingError } from "@/lib/services/proposal-pricing";
import { ProposalNotFoundError } from "@/lib/services/proposals";

const noStore = { "cache-control": "no-store" };

function jsonError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
) {
  return Response.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status, headers: noStore },
  );
}

export function proposalApiError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError(
      400,
      "INVALID_INPUT",
      "The request contains invalid proposal data.",
      error.issues.map((issue) => ({
        path: issue.path.join(".") || "input",
        message: issue.message,
      })),
    );
  }
  if (error instanceof ProposalNotFoundError) {
    return jsonError(404, "NOT_FOUND", "Proposal not found.");
  }
  if (error instanceof ProposalExpiredError) {
    return jsonError(410, "EXPIRED", "This proposal has expired.");
  }
  if (error instanceof ProposalAlreadyAcceptedError) {
    return jsonError(409, "ALREADY_ACCEPTED", "This proposal was already accepted.");
  }
  if (error instanceof ProposalNotPublishableError) {
    return jsonError(
      422,
      "NOT_PUBLISHABLE",
      error.message,
      error.missingFields,
    );
  }
  if (error instanceof ProposalStateConflictError) {
    return jsonError(409, "INVALID_STATE", error.message);
  }
  if (error instanceof ProposalPricingError) {
    if (
      error.code === "DUPLICATE_SELECTION" ||
      error.code === "UNKNOWN_SELECTION"
    ) {
      return jsonError(
        400,
        "INVALID_SELECTION",
        "One or more selected options are invalid.",
      );
    }
    if (error.code === "AMOUNT_OVERFLOW") {
      return jsonError(
        422,
        "PRICE_LIMIT",
        "The selected options exceed the supported total.",
      );
    }
  }

  console.error("Proposal API request failed.", {
    errorType: error instanceof Error ? error.name : "UnknownError",
  });
  return jsonError(
    500,
    "INTERNAL_ERROR",
    "The request could not be completed. Please try again.",
  );
}

export function unauthorizedProposalRequest() {
  return jsonError(401, "UNAUTHORIZED", "Authentication is required.");
}

export async function readProposalJson(request: Request) {
  try {
    return { ok: true as const, value: (await request.json()) as unknown };
  } catch {
    return {
      ok: false as const,
      response: jsonError(400, "INVALID_JSON", "The request body must be valid JSON."),
    };
  }
}
