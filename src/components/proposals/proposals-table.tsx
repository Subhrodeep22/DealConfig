"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Search,
  Send,
} from "lucide-react";
import { ProposalStatusBadge } from "@/components/proposals/status-badge";
import { formatMinorUnits } from "@/lib/format-currency";

export type ProposalListItem = {
  id: string;
  slug: string;
  title: string;
  clientName: string | null;
  clientCompany: string | null;
  currency: string;
  basePrice: number;
  status: "DRAFT" | "PUBLISHED" | "ACCEPTED" | "EXPIRED";
  updatedAt: string;
};

type Props = {
  initialProposals: ProposalListItem[];
};

const statusFilters: Array<{
  value: "ALL" | ProposalListItem["status"];
  label: string;
}> = [
  { value: "ALL", label: "All" },
  { value: "DRAFT", label: "Draft" },
  { value: "PUBLISHED", label: "Published" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "EXPIRED", label: "Expired" },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function ProposalsTable({ initialProposals }: Props) {
  const router = useRouter();
  const [proposals, setProposals] = useState(initialProposals);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | ProposalListItem["status"]
  >("ALL");
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
    proposalId?: string;
  } | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return proposals.filter((proposal) => {
      if (statusFilter !== "ALL" && proposal.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      const haystacks = [
        proposal.title,
        proposal.clientCompany ?? "",
        proposal.clientName ?? "",
      ];
      return haystacks.some((value) => value.toLowerCase().includes(query));
    });
  }, [proposals, search, statusFilter]);

  async function copyPublicLink(proposal: ProposalListItem) {
    const url = `${window.location.origin}/p/${encodeURIComponent(proposal.slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(proposal.id);
      setTimeout(() => setCopiedId((current) => (current === proposal.id ? null : current)), 2000);
    } catch {
      setFeedback({
        type: "error",
        message: "Could not copy the link automatically. Open the public view to copy the URL.",
      });
    }
  }

  async function handlePublish(proposal: ProposalListItem) {
    setFeedback(null);
    setPublishingId(proposal.id);
    try {
      const response = await fetch(
        `/api/proposals/${encodeURIComponent(proposal.id)}/publish`,
        { method: "POST" },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          isRecord(result) &&
          isRecord(result.error) &&
          typeof result.error.message === "string"
            ? result.error.message
            : "Could not publish proposal.";
        const details =
          isRecord(result) &&
          isRecord(result.error) &&
          Array.isArray(result.error.details)
            ? result.error.details
                .filter((item): item is string => typeof item === "string")
                .join(", ")
            : "";
        setFeedback({
          type: "error",
          message: details ? `${message} Missing: ${details}.` : message,
          proposalId: proposal.id,
        });
        return;
      }

      setProposals((current) =>
        current.map((item) =>
          item.id === proposal.id
            ? {
                ...item,
                status: "PUBLISHED",
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),
      );
      setFeedback({
        type: "success",
        message: `Published "${proposal.title}". Your customer link is ready.`,
        proposalId: proposal.id,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while publishing proposal. Please try again.",
      });
    } finally {
      setPublishingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            aria-label="Search proposals by title or client"
            className="h-10 w-full rounded-md border border-slate-200 bg-white pr-3 pl-9 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by title or client..."
            type="search"
            value={search}
          />
        </div>

        <div
          aria-label="Filter by status"
          className="flex flex-wrap gap-1.5"
          role="group"
        >
          {statusFilters.map((filter) => {
            const active = statusFilter === filter.value;
            return (
              <button
                aria-pressed={active}
                className={`h-8 rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] ${
                  active
                    ? "bg-[#0F172A] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                }`}
                key={filter.value}
                onClick={() => setStatusFilter(filter.value)}
                type="button"
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex flex-col justify-between gap-2 rounded-lg border px-4 py-3 text-sm sm:flex-row sm:items-center ${
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
          role="status"
        >
          <span>{feedback.message}</span>
          {feedback.proposalId && (
            <Link
              className="shrink-0 text-xs font-semibold underline underline-offset-2"
              href={`/dashboard/proposals/${feedback.proposalId}`}
            >
              {feedback.type === "error" ? "Complete in editor" : "View proposal details"}
            </Link>
          )}
        </div>
      )}

      {proposals.length === 0 ? (
        <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-white px-6 py-16 text-center shadow-xs">
          <span className="grid size-12 place-items-center rounded-lg bg-slate-100 text-slate-500">
            <FileText aria-hidden="true" className="size-5" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-[#0F172A]">
            No proposals yet
          </h2>
          <p className="mt-1 max-w-md text-sm text-[#64748B]">
            Create your first proposal manually or ask Claude to draft one via
            the MCP integration.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#059669] px-4 text-sm font-medium text-white hover:bg-emerald-700"
              href="/dashboard/proposals/new"
            >
              <Plus aria-hidden="true" className="size-4" />
              New Proposal
            </Link>
            <Link
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              href="/dashboard/integrations"
            >
              Connect Claude
            </Link>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center shadow-xs">
          <p className="text-sm font-medium text-[#0F172A]">
            No proposals match your filters
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Try clearing your search query or selecting a different status.
          </p>
          <button
            className="mt-4 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            onClick={() => {
              setSearch("");
              setStatusFilter("ALL");
            }}
            type="button"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-[#64748B]">
                  <th className="px-5 py-3.5">Proposal</th>
                  <th className="px-4 py-3.5">Client</th>
                  <th className="px-4 py-3.5">Base price</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Last updated</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((proposal) => {
                  const clientLabel =
                    proposal.clientCompany || proposal.clientName || "—";
                  const isPublishing = publishingId === proposal.id;
                  return (
                    <tr
                      className="transition-colors hover:bg-slate-50/60"
                      key={proposal.id}
                    >
                      <td className="max-w-xs px-5 py-4">
                        <Link
                          className="block truncate font-medium text-[#0F172A] hover:text-[#059669]"
                          href={`/dashboard/proposals/${proposal.id}`}
                        >
                          {proposal.title}
                        </Link>
                      </td>
                      <td className="max-w-[180px] truncate px-4 py-4 text-slate-600">
                        {clientLabel}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 font-medium text-[#0F172A]">
                        {formatMinorUnits(proposal.basePrice, proposal.currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <ProposalStatusBadge status={proposal.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-xs text-[#64748B]">
                        {new Date(proposal.updatedAt).toLocaleDateString("en", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {proposal.status === "DRAFT" && (
                            <>
                              <Link
                                className="inline-flex h-8 items-center rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                href={`/dashboard/proposals/${proposal.id}`}
                              >
                                Open editor
                              </Link>
                              <button
                                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#059669] px-2.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                                disabled={isPublishing}
                                onClick={() => void handlePublish(proposal)}
                                type="button"
                              >
                                {isPublishing ? (
                                  <Loader2
                                    aria-hidden="true"
                                    className="size-3.5 animate-spin"
                                  />
                                ) : (
                                  <Send aria-hidden="true" className="size-3.5" />
                                )}
                                Publish
                              </button>
                            </>
                          )}
                          {proposal.status === "PUBLISHED" && (
                            <>
                              <Link
                                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                href={`/p/${encodeURIComponent(proposal.slug)}`}
                                target="_blank"
                              >
                                View proposal
                                <ExternalLink aria-hidden="true" className="size-3" />
                              </Link>
                              <button
                                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                onClick={() => void copyPublicLink(proposal)}
                                type="button"
                              >
                                {copiedId === proposal.id ? (
                                  <Check aria-hidden="true" className="size-3.5 text-[#059669]" />
                                ) : (
                                  <Copy aria-hidden="true" className="size-3.5" />
                                )}
                                {copiedId === proposal.id ? "Copied" : "Copy link"}
                              </button>
                              <Link
                                className="inline-flex h-8 items-center rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                href={`/dashboard/proposals/${proposal.id}`}
                              >
                                View details
                              </Link>
                            </>
                          )}
                          {proposal.status === "ACCEPTED" && (
                            <>
                              <Link
                                className="inline-flex h-8 items-center rounded-md bg-emerald-50 px-2.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                                href={`/dashboard/proposals/${proposal.id}`}
                              >
                                View acceptance details
                              </Link>
                              <Link
                                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                href={`/p/${encodeURIComponent(proposal.slug)}`}
                                target="_blank"
                              >
                                View public proposal
                                <ExternalLink aria-hidden="true" className="size-3" />
                              </Link>
                            </>
                          )}
                          {proposal.status === "EXPIRED" && (
                            <Link
                              className="inline-flex h-8 items-center rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              href={`/dashboard/proposals/${proposal.id}`}
                            >
                              View details
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-slate-100 md:hidden">
            {filtered.map((proposal) => {
              const clientLabel =
                proposal.clientCompany || proposal.clientName || "No client set";
              const isPublishing = publishingId === proposal.id;
              return (
                <li className="space-y-3 p-4" key={proposal.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        className="block truncate text-sm font-semibold text-[#0F172A]"
                        href={`/dashboard/proposals/${proposal.id}`}
                      >
                        {proposal.title}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-[#64748B]">
                        {clientLabel}
                      </p>
                    </div>
                    <ProposalStatusBadge status={proposal.status} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span className="font-medium text-[#0F172A]">
                      {formatMinorUnits(proposal.basePrice, proposal.currency)}
                    </span>
                    <span>
                      Updated{" "}
                      {new Date(proposal.updatedAt).toLocaleDateString("en", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {proposal.status === "DRAFT" && (
                      <>
                        <Link
                          className="inline-flex h-8 items-center rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700"
                          href={`/dashboard/proposals/${proposal.id}`}
                        >
                          Open editor
                        </Link>
                        <button
                          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#059669] px-3 text-xs font-medium text-white disabled:opacity-60"
                          disabled={isPublishing}
                          onClick={() => void handlePublish(proposal)}
                          type="button"
                        >
                          {isPublishing ? "Publishing..." : "Publish"}
                        </button>
                      </>
                    )}
                    {proposal.status === "PUBLISHED" && (
                      <>
                        <Link
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700"
                          href={`/p/${encodeURIComponent(proposal.slug)}`}
                          target="_blank"
                        >
                          View proposal
                        </Link>
                        <button
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700"
                          onClick={() => void copyPublicLink(proposal)}
                          type="button"
                        >
                          {copiedId === proposal.id ? "Copied" : "Copy link"}
                        </button>
                        <Link
                          className="inline-flex h-8 items-center rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700"
                          href={`/dashboard/proposals/${proposal.id}`}
                        >
                          View details
                        </Link>
                      </>
                    )}
                    {proposal.status === "ACCEPTED" && (
                      <>
                        <Link
                          className="inline-flex h-8 items-center rounded-md bg-emerald-50 px-3 text-xs font-medium text-emerald-800"
                          href={`/dashboard/proposals/${proposal.id}`}
                        >
                          View acceptance details
                        </Link>
                        <Link
                          className="inline-flex h-8 items-center rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700"
                          href={`/p/${encodeURIComponent(proposal.slug)}`}
                          target="_blank"
                        >
                          View public proposal
                        </Link>
                      </>
                    )}
                    {proposal.status === "EXPIRED" && (
                      <Link
                        className="inline-flex h-8 items-center rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700"
                        href={`/dashboard/proposals/${proposal.id}`}
                      >
                        View details
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
