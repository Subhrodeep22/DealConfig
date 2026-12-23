import { Check } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

export function AuthPanel({
  title,
  description,
  children,
}: Readonly<{
  title: string;
  description: string;
  children: React.ReactNode;
}>) {
  return (
    <section className="grid w-full max-w-5xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_24px_72px_-48px_rgba(15,23,42,0.38)] md:min-h-[570px] md:grid-cols-[0.92fr_1.08fr]">
      <aside className="hidden flex-col justify-between bg-slate-950 px-10 py-10 text-white md:flex lg:px-12">
        <div>
          <BrandMark inverse />
          <div className="mt-20">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-300">
              Proposals, made clear
            </p>
            <h2 className="mt-4 max-w-sm text-3xl font-semibold leading-tight tracking-[-0.035em]">
              Move from conversation to a confident yes.
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">
              Bring project scope, optional services and pricing together in one
              clear place.
            </p>
          </div>
        </div>
        <ul className="space-y-3 border-t border-white/10 pt-6 text-sm text-slate-300">
          {["Clear project scope", "Flexible options", "Straightforward pricing"].map(
            (item) => (
              <li className="flex items-center gap-2.5" key={item}>
                <Check aria-hidden="true" className="size-4 text-emerald-300" />
                {item}
              </li>
            ),
          )}
        </ul>
      </aside>
      <div className="flex items-center px-6 py-8 sm:px-10 sm:py-12 lg:px-14">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-9 md:hidden">
            <BrandMark />
          </div>
          <div className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
              Your workspace
            </p>
            <h1 className="mt-2 text-[1.7rem] font-semibold tracking-[-0.035em] text-slate-950">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
          </div>
          {children}
        </div>
      </div>
    </section>
  );
}
