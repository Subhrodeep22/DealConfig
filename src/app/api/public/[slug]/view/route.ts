import { after } from "next/server";
import { z } from "zod";
import { proposalApiError } from "@/lib/api/proposal-errors";
import { recordProposalView } from "@/lib/services/proposal-lifecycle";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

const slugSchema = z.string().min(16).max(64).regex(/^[A-Za-z0-9_-]+$/);

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    slugSchema.parse(slug);
    after(async () => {
      try {
        await recordProposalView(slug);
      } catch (error) {
        console.error("Proposal view tracking failed.", {
          errorType: error instanceof Error ? error.name : "UnknownError",
        });
      }
    });
    return new Response(null, {
      status: 202,
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    return proposalApiError(error);
  }
}
