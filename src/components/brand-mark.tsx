import { FileCheck2 } from "lucide-react";

export function BrandMark({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-lg bg-emerald-600 text-white">
        <FileCheck2 aria-hidden="true" className="size-[18px]" strokeWidth={2.2} />
      </span>
      <span className={`text-[15px] font-semibold tracking-[-0.02em] ${inverse ? "text-white" : "text-slate-950"}`}>
        DealConfig
      </span>
    </span>
  );
}
