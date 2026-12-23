type ProposalStatus = "DRAFT" | "PUBLISHED" | "ACCEPTED" | "EXPIRED";

const statusStyles: Record<ProposalStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  PUBLISHED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  ACCEPTED: "bg-emerald-600 text-white border-emerald-600",
  EXPIRED: "bg-amber-50 text-amber-800 border-amber-200",
};

const statusLabels: Record<ProposalStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ACCEPTED: "Accepted",
  EXPIRED: "Expired",
};

export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusStyles[status]}`}
    >
      {statusLabels[status]}
    </span>
  );
}
