import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { ProposalsTable } from "@/components/proposals/proposals-table";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/session";

export default async function ProposalsPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const proposals = await prisma.proposal.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      slug: true,
      title: true,
      clientName: true,
      clientCompany: true,
      currency: true,
      basePrice: true,
      status: true,
      updatedAt: true,
    },
  });

  const serialized = proposals.map((proposal) => ({
    ...proposal,
    updatedAt: proposal.updatedAt.toISOString(),
  }));

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#059669]">Proposals</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#0F172A]">
            Manage proposals
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Edit drafts, publish customer links, and review accepted agreements.
          </p>
        </div>
        <Link
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#059669] px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
          href="/dashboard/proposals/new"
        >
          <Plus aria-hidden="true" className="size-4" />
          New Proposal
        </Link>
      </div>

      <ProposalsTable initialProposals={serialized} />
    </main>
  );
}
