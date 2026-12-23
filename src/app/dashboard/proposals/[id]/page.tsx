import { notFound, redirect } from "next/navigation";
import {
  ProposalDetails,
  type AcceptedSnapshotData,
} from "@/components/proposals/proposal-details";
import { ProposalEditor } from "@/components/proposals/proposal-editor";
import { minorUnitsToDecimalString } from "@/lib/format-currency";
import { appOrigin } from "@/lib/mcp/config";
import { prisma } from "@/lib/prisma";
import {
  proposalCurrencySchema,
  type ProposalCurrency,
} from "@/lib/services/proposal-currency";
import {
  readProposalAddOns,
  readProposalMaintenancePlans,
} from "@/lib/services/proposal-pricing";
import { getProposal, ProposalNotFoundError } from "@/lib/services/proposals";
import { getServerSession } from "@/lib/session";

type PageProps = {
  params: Promise<{ id: string }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readScope(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function readMilestones(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is Record<string, unknown> => isRecord(entry))
    .filter((entry) => typeof entry.name === "string")
    .map((entry) => ({
      name: entry.name as string,
      ...(typeof entry.description === "string"
        ? { description: entry.description }
        : {}),
      ...(typeof entry.dueInDays === "number"
        ? { dueInDays: entry.dueInDays }
        : {}),
    }));
}

export default async function ProposalDetailPage({ params }: PageProps) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;
  let proposal: Awaited<ReturnType<typeof getProposal>>;
  try {
    proposal = await getProposal(session.user.id, id);
  } catch (error) {
    if (error instanceof ProposalNotFoundError) {
      notFound();
    }
    throw error;
  }

  const parsedCurrency = proposalCurrencySchema.safeParse(proposal.currency);
  const currency: ProposalCurrency = parsedCurrency.success
    ? parsedCurrency.data
    : "USD";
  const addOns = readProposalAddOns(proposal.addOns);
  const maintenancePlans = readProposalMaintenancePlans(
    proposal.maintenancePlans,
  );
  const milestones = readMilestones(proposal.milestones);
  const scope = readScope(proposal.scope);

  if (proposal.status === "DRAFT") {
    return (
      <ProposalEditor
        initialData={{
          id: proposal.id,
          slug: proposal.slug,
          status: proposal.status,
          title: proposal.title,
          sellerCompany: proposal.sellerCompany ?? "",
          clientCompany: proposal.clientCompany ?? "",
          clientName: proposal.clientName ?? "",
          clientEmail: proposal.clientEmail ?? "",
          description: proposal.description ?? "",
          currency,
          basePrice: minorUnitsToDecimalString(proposal.basePrice, currency),
          estimatedDuration: proposal.estimatedDuration ?? "",
          scope,
          addOns: addOns.map((item) => ({
            id: item.id,
            name: item.name,
            description: item.description ?? "",
            price: minorUnitsToDecimalString(item.priceMinorUnits, currency),
          })),
          maintenancePlans: maintenancePlans.map((plan) => ({
            id: plan.id,
            name: plan.name,
            description: plan.description ?? "",
            recurringPrice: minorUnitsToDecimalString(
              plan.recurringPriceMinorUnits,
              currency,
            ),
            billingPeriod: plan.billingPeriod,
          })),
          milestones: milestones.map((milestone, index) => ({
            id: `milestone-${index}`,
            name: milestone.name,
            description: milestone.description ?? "",
            dueInDays:
              milestone.dueInDays !== undefined
                ? String(milestone.dueInDays)
                : "",
          })),
          terms: proposal.terms ?? "",
          expiresAt: proposal.expiresAt
            ? proposal.expiresAt.toISOString().slice(0, 10)
            : "",
        }}
        mode="edit"
      />
    );
  }

  const activities = await prisma.proposalActivity.findMany({
    where: { proposalId: proposal.id, proposal: { userId: session.user.id } },
    orderBy: { createdAt: "desc" },
    take: 25,
    select: { id: true, eventType: true, createdAt: true },
  });

  const publicUrl = new URL(
    `/p/${encodeURIComponent(proposal.slug)}`,
    appOrigin,
  ).toString();

  const snapshot =
    proposal.status === "ACCEPTED" &&
    proposal.response &&
    isRecord(proposal.response.acceptedSnapshot)
      ? (proposal.response.acceptedSnapshot as AcceptedSnapshotData)
      : null;

  return (
    <ProposalDetails
      proposal={{
        id: proposal.id,
        slug: proposal.slug,
        status: proposal.status,
        title: proposal.title,
        sellerCompany: proposal.sellerCompany,
        clientCompany: proposal.clientCompany,
        clientName: proposal.clientName,
        clientEmail: proposal.clientEmail,
        description: proposal.description,
        currency,
        basePriceMinorUnits: proposal.basePrice,
        scope,
        addOns,
        maintenancePlans,
        milestones,
        estimatedDuration: proposal.estimatedDuration,
        terms: proposal.terms,
        expiresAt: proposal.expiresAt?.toISOString() ?? null,
        publishedAt: proposal.publishedAt?.toISOString() ?? null,
        publicUrl,
        acceptanceSnapshot: snapshot,
        activities: activities.map((item) => ({
          id: item.id,
          eventType: item.eventType,
          createdAt: item.createdAt.toISOString(),
        })),
      }}
    />
  );
}
