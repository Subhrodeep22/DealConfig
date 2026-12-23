import {
  proposalApiError,
  readProposalJson,
  unauthorizedProposalRequest,
} from "@/lib/api/proposal-errors";
import { getServerSession } from "@/lib/session";
import {
  getProposal,
} from "@/lib/services/proposals";
import { updateProposal } from "@/lib/services/proposal-lifecycle";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const noStore = { "cache-control": "no-store" };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const session = await getServerSession();
    if (!session) return unauthorizedProposalRequest();
    const { id } = await context.params;
    const proposal = await getProposal(session.user.id, id);
    return Response.json({ proposal }, { headers: noStore });
  } catch (error) {
    return proposalApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await getServerSession();
    if (!session) return unauthorizedProposalRequest();
    const body = await readProposalJson(request);
    if (!body.ok) return body.response;
    const { id } = await context.params;
    await updateProposal(session.user.id, id, body.value);
    const proposal = await getProposal(session.user.id, id);
    return Response.json({ proposal }, { headers: noStore });
  } catch (error) {
    return proposalApiError(error);
  }
}
