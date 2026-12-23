import {
  proposalApiError,
  readProposalJson,
  unauthorizedProposalRequest,
} from "@/lib/api/proposal-errors";
import { getServerSession } from "@/lib/session";
import {
  createProposal,
  listProposals,
  listProposalsInputSchema,
} from "@/lib/services/proposals";

const noStore = { "cache-control": "no-store" };

export async function GET(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) return unauthorizedProposalRequest();

    const params = new URL(request.url).searchParams;
    const allowed = new Set(["limit", "status"]);
    if ([...params.keys()].some((key) => !allowed.has(key))) {
      return Response.json(
        { error: { code: "INVALID_INPUT", message: "Invalid list filters." } },
        { status: 400, headers: noStore },
      );
    }
    if (params.getAll("limit").length > 1 || params.getAll("status").length > 1) {
      return Response.json(
        { error: { code: "INVALID_INPUT", message: "Invalid list filters." } },
        { status: 400, headers: noStore },
      );
    }

    const input: Record<string, unknown> = {};
    const limit = params.get("limit");
    const status = params.get("status");
    if (limit !== null) input.limit = Number(limit);
    if (status !== null) input.status = status;
    const filters = listProposalsInputSchema.parse(input);
    const proposals = await listProposals(session.user.id, filters);
    return Response.json({ proposals }, { headers: noStore });
  } catch (error) {
    return proposalApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession();
    if (!session) return unauthorizedProposalRequest();
    const body = await readProposalJson(request);
    if (!body.ok) return body.response;

    const proposal = await createProposal(session.user.id, body.value);
    return Response.json(
      { proposal },
      { status: 201, headers: noStore },
    );
  } catch (error) {
    return proposalApiError(error);
  }
}
