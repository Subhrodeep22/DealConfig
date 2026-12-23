import {
  proposalApiError,
  unauthorizedProposalRequest,
} from "@/lib/api/proposal-errors";
import { getServerSession } from "@/lib/session";
import { publishProposal } from "@/lib/services/proposal-lifecycle";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  try {
    const session = await getServerSession();
    if (!session) return unauthorizedProposalRequest();
    const { id } = await context.params;
    const proposal = await publishProposal(session.user.id, id);
    return Response.json(
      { proposal },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return proposalApiError(error);
  }
}
