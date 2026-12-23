import { notFound } from "next/navigation";
import { Clock } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { PublicProposalView } from "@/components/proposals/public-proposal";
import {
  ProposalExpiredError,
  type PublicProposal,
  getPublicProposal,
} from "@/lib/services/proposal-lifecycle";
import { ProposalNotFoundError } from "@/lib/services/proposals";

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
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
        <div className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex h-16 max-w-4xl items-center px-5">
            <BrandMark />
          </div>
        </div>
        <main className="mx-auto flex max-w-lg flex-col items-start px-5 py-20">
          <span className="grid size-11 place-items-center rounded-lg bg-amber-50 text-amber-700">
            <Clock aria-hidden="true" className="size-5" />
          </span>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-[#0F172A]">
            This proposal has expired
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#64748B]">
            The validity window for this commercial proposal has passed. Please
            contact the sender if you need an updated proposal link.
          </p>
        </main>
      </div>
    );
  }
  if (!proposal) {
    notFound();
  }
  return <PublicProposalView proposal={proposal} slug={slug} />;
}
