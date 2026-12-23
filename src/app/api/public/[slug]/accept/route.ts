import {
  proposalApiError,
  readProposalJson,
} from "@/lib/api/proposal-errors";
import { acceptProposal } from "@/lib/services/proposal-lifecycle";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const body = await readProposalJson(request);
  if (!body.ok) return body.response;
  try {
    const { slug } = await context.params;
    const result = await acceptProposal(slug, body.value);
    return Response.json(
      result,
      { status: 201, headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return proposalApiError(error);
  }
}
