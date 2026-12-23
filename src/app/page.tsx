import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileEdit,
  Layers,
  Plug,
  Send,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { InteractiveProposalPreview } from "@/components/landing/interactive-proposal-preview";

const workflowSteps = [
  {
    step: "01",
    title: "Create",
    description:
      "Draft structured commercial proposals with Claude from your sales notes or build them directly in DealConfig.",
    icon: FileEdit,
  },
  {
    step: "02",
    title: "Configure",
    description:
      "Share a clean, branded link where clients review scope and choose optional add-ons or maintenance.",
    icon: Layers,
  },
  {
    step: "03",
    title: "Close",
    description:
      "Capture client acceptance with accurate totals and a permanent record of the agreed terms.",
    icon: Send,
  },
];

const capabilities = [
  "Keep one-time project pricing separate from recurring maintenance",
  "Present transparent pricing in your client's preferred currency",
  "Set proposal expiry dates and lock terms upon client acceptance",
  "Let clients review and accept without creating an account",
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between px-4 sm:px-8">
          <Link href="/">
            <BrandMark />
          </Link>
          <nav className="flex items-center gap-3">
            <Link
              className="inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-medium text-slate-600 transition-colors hover:text-[#0F172A]"
              href="/login"
            >
              Sign In
            </Link>
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#059669] px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
              href="/register"
            >
              Get Started
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
                From conversation to commercial agreement
              </p>
              <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-[#0F172A] sm:text-5xl">
                Turn client conversations into proposals that close.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-[#64748B] sm:text-lg">
                Create commercial proposals with Claude, refine them in
                DealConfig, and let clients configure and accept the right
                solution.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#059669] px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                  href="/register"
                >
                  Get Started
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <Link
                  className="inline-flex h-11 items-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
                  href="/login"
                >
                  Sign In
                </Link>
              </div>
            </div>

            <div>
              <InteractiveProposalPreview />
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="max-w-xl">
              <h2 className="text-2xl font-semibold tracking-[-0.03em] text-[#0F172A]">
                Three steps from discovery to agreement
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#64748B]">
                Built for software agencies and service businesses that want
                clear, structured proposals without spreadsheet friction.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {workflowSteps.map((item) => (
                <article
                  className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-6"
                  key={item.step}
                >
                  <div className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-lg bg-emerald-50 text-[#059669]">
                      <item.icon aria-hidden="true" className="size-5" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-400">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-base font-semibold text-[#0F172A]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[#64748B]">
                    {item.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
              <h2 className="text-lg font-semibold text-[#0F172A]">
                Interactive commercial proposals
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#64748B]">
                Replace static documents with clear scope, flexible options, and
                transparent pricing that clients can review in minutes.
              </p>
              <ul className="mt-6 space-y-3">
                {capabilities.map((capability) => (
                  <li
                    className="flex items-start gap-2.5 text-sm text-slate-700"
                    key={capability}
                  >
                    <CheckCircle2
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-[#059669]"
                    />
                    <span>{capability}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-lg bg-emerald-50 text-[#059669]">
                  <Plug aria-hidden="true" className="size-4" />
                </span>
                <h2 className="text-lg font-semibold text-[#0F172A]">
                  Works alongside Claude
                </h2>
              </div>
              <p className="mt-3 text-sm leading-6 text-[#64748B]">
                Connect your DealConfig workspace to Claude so you can draft,
                refine, and publish proposals directly from meeting notes and
                client conversations. You keep full control over pricing,
                approvals, and customer links inside DealConfig.
              </p>
              <div className="mt-6 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-600">
                Draft in conversation, review in the DealConfig editor, and
                share one reliable link with your client.
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-[#64748B] sm:flex-row sm:px-8">
          <p>DealConfig — From conversation to commercial agreement.</p>
          <div className="flex items-center gap-5">
            <Link className="hover:text-[#0F172A]" href="/login">
              Sign In
            </Link>
            <Link className="hover:text-[#0F172A]" href="/register">
              Get Started
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
