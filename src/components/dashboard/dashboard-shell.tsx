"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  FileText,
  LayoutDashboard,
  Menu,
  Plug,
  Plus,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { LogoutButton } from "@/components/dashboard/logout-button";

type DashboardShellProps = {
  user: {
    name: string;
    email: string;
    initials: string;
  };
  children: React.ReactNode;
};

const navItems = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/proposals", label: "Proposals", icon: FileText },
  { href: "/dashboard/integrations", label: "Integrations", icon: Plug },
];

function isRouteActive(pathname: string, href: string) {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getPageSectionTitle(pathname: string) {
  if (pathname === "/dashboard") return "Overview";
  if (pathname === "/dashboard/proposals/new") return "New proposal";
  if (pathname.startsWith("/dashboard/proposals/")) return "Proposal";
  if (pathname === "/dashboard/proposals") return "Proposals";
  if (pathname === "/dashboard/integrations") return "Integrations";
  return "Overview";
}

export function DashboardShell({ user, children }: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const sectionTitle = getPageSectionTitle(pathname);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-[68px] items-center border-b border-slate-100 px-6">
          <Link aria-label="DealConfig dashboard" href="/dashboard">
            <BrandMark />
          </Link>
        </div>

        <div className="px-4 pt-5">
          <Link
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#059669] px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            href="/dashboard/proposals/new"
          >
            <Plus aria-hidden="true" className="size-4" />
            New Proposal
          </Link>
        </div>

        <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-5">
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
            Workspace
          </p>
          {navItems.map((item) => {
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={`flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  active
                    ? "bg-emerald-50 text-emerald-800"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                }`}
                href={item.href}
                key={item.href}
              >
                <item.icon aria-hidden="true" className="size-[17px]" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-slate-100 px-6 py-5">
          <p className="text-xs font-medium text-slate-600">DealConfig</p>
          <p className="mt-1 text-xs leading-5 text-slate-400">
            From conversation to commercial agreement.
          </p>
        </div>
      </aside>

      <div className="md:pl-64">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
          <div className="flex h-[68px] items-center justify-between px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <button
                aria-controls="mobile-workspace-nav"
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
                className="inline-flex size-9 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 md:hidden"
                onClick={() => setMobileMenuOpen((open) => !open)}
                type="button"
              >
                {mobileMenuOpen ? (
                  <X aria-hidden="true" className="size-4" />
                ) : (
                  <Menu aria-hidden="true" className="size-4" />
                )}
              </button>
              <Link className="md:hidden" href="/dashboard">
                <BrandMark />
              </Link>
              <span className="hidden text-slate-500 md:inline">Workspace</span>
              <ChevronRight
                aria-hidden="true"
                className="hidden size-4 text-slate-400 md:block"
              />
              <span className="hidden font-medium text-slate-900 md:inline">
                {sectionTitle}
              </span>
            </div>

            <div className="ml-4 flex shrink-0 items-center gap-3 sm:gap-4">
              <Link
                className="hidden h-9 items-center gap-1.5 rounded-lg bg-[#059669] px-3 text-xs font-medium text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 sm:inline-flex md:hidden"
                href="/dashboard/proposals/new"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                New Proposal
              </Link>
              <div className="grid size-9 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                <span aria-label={`${user.name} profile`}>{user.initials}</span>
              </div>
              <div className="hidden min-w-0 sm:block">
                <p className="max-w-48 truncate text-sm font-medium text-slate-900">
                  {user.name}
                </p>
                <p className="max-w-48 truncate text-xs text-slate-500">
                  {user.email}
                </p>
              </div>
              <span aria-hidden="true" className="h-7 w-px bg-slate-200" />
              <LogoutButton />
            </div>
          </div>

          {mobileMenuOpen && (
            <nav
              aria-label="Mobile navigation"
              className="border-t border-slate-100 bg-white px-4 py-3 md:hidden"
              id="mobile-workspace-nav"
            >
              <div className="space-y-1">
                {navItems.map((item) => {
                  const active = isRouteActive(pathname, item.href);
                  return (
                    <Link
                      aria-current={active ? "page" : undefined}
                      className={`flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium ${
                        active
                          ? "bg-emerald-50 text-emerald-800"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                      }`}
                      href={item.href}
                      key={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <item.icon aria-hidden="true" className="size-4" />
                      {item.label}
                    </Link>
                  );
                })}
                <Link
                  className="mt-2 flex h-10 items-center justify-center gap-2 rounded-lg bg-[#059669] px-3 text-sm font-medium text-white hover:bg-emerald-700"
                  href="/dashboard/proposals/new"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Plus aria-hidden="true" className="size-4" />
                  New Proposal
                </Link>
              </div>
            </nav>
          )}
        </header>
        {children}
      </div>
    </div>
  );
}
