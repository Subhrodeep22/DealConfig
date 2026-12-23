import { notFound } from "next/navigation";
import {
  ProposalExpiredError,
  type PublicProposal,
  getPublicProposal,
} from "@/lib/services/proposal-lifecycle";
import { ProposalNotFoundError } from "@/lib/services/proposals";
import { PublicProposalView } from "@/components/proposals/public-proposal";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function PublicProposalPage({ params }: PageProps) {
  const { slug } = await params;
  let proposal: PublicProposal | null = null;
  let expired = false;
  try {
    proposal = await getPublicProposal(slug);
  } catch (error) {
    if (error instanceof ProposalNotFoundError) {
      notFound();
    }
    if (error instanceof ProposalExpiredError) {
      expired = true;
    } else {
      throw error;
    }
  }

  if (expired) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center px-5 py-12">
        <h1 className="text-2xl font-semibold text-slate-950">
          This proposal has expired
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Contact the proposal sender if you need an updated version.
        </p>
      </main>
    );
  }
  if (!proposal) {
    notFound();
  }
  return <PublicProposalView proposal={proposal} slug={slug} />;
}
