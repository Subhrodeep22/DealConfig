import { proposalApiError } from "@/lib/api/proposal-errors";
import { getPublicProposal } from "@/lib/services/proposal-lifecycle";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const proposal = await getPublicProposal(slug);
    return Response.json(
      { proposal },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return proposalApiError(error);
  }
}
