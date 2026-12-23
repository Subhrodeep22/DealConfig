import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, LayoutDashboard } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { LogoutButton } from "@/components/dashboard/logout-button";
import { getServerSession } from "@/lib/session";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const accountName = session.user.name?.trim() || session.user.email;
  const initials = accountName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-[68px] items-center border-b border-slate-100 px-6">
          <Link aria-label="DealConfig dashboard" href="/dashboard">
            <BrandMark />
          </Link>
        </div>
        <nav aria-label="Main navigation" className="px-3 py-6">
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            Workspace
          </p>
          <Link
            aria-current="page"
            className="flex h-10 items-center gap-3 rounded-md bg-emerald-50 px-3 text-sm font-medium text-emerald-800"
            href="/dashboard"
          >
            <LayoutDashboard aria-hidden="true" className="size-[17px]" />
            Overview
          </Link>
        </nav>
        <div className="mt-auto border-t border-slate-100 px-6 py-5">
          <p className="text-xs font-medium text-slate-500">DealConfig workspace</p>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            Clear proposals. Confident decisions.
          </p>
        </div>
      </aside>

      <div className="md:pl-64">
        <header className="sticky top-0 z-10 flex h-[68px] items-center justify-between border-b border-slate-200 bg-white px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="md:hidden">
              <BrandMark />
            </span>
            <span className="hidden text-slate-500 md:inline">Workspace</span>
            <ChevronRight aria-hidden="true" className="hidden size-4 text-slate-400 md:block" />
            <span className="hidden font-medium text-slate-900 md:inline">Overview</span>
          </div>
          <div className="ml-4 flex shrink-0 items-center gap-3 sm:gap-4">
            <div className="grid size-9 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
              <span aria-label={`${accountName} profile`}>{initials}</span>
            </div>
            <div className="hidden min-w-0 sm:block">
              <p className="max-w-48 truncate text-sm font-medium text-slate-900">
                {accountName}
              </p>
              <p className="max-w-48 truncate text-xs text-slate-500">
                {session.user.email}
              </p>
            </div>
            <span className="h-7 w-px bg-slate-200" aria-hidden="true" />
            <LogoutButton />
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
