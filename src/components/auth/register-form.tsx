"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { LockKeyhole, Mail, UserPlus, UserRound } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { registerSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { AuthPanel } from "@/components/auth/auth-panel";

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loginQuery = searchParams.toString();
  const loginHref = loginQuery ? `/login?${loginQuery}` : "/login";
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const form = new FormData(event.currentTarget);
    const parsed = registerSchema.safeParse({
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid registration details.");
      return;
    }

    setLoading(true);
    const result = await authClient.signUp.email({
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password,
      callbackURL: "/dashboard",
    });
    setLoading(false);

    if (result.error) {
      setError(result.error.message ?? "Unable to create account.");
      return;
    }
    const data: unknown = result.data;
    if (
      typeof data === "object" &&
      data !== null &&
      "redirect" in data &&
      data.redirect === true &&
      "url" in data &&
      typeof data.url === "string"
    ) {
      window.location.assign(data.url);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <AuthPanel
      title="Create your account"
      description="Set up your workspace and start shaping better proposals."
    >
      <form className="space-y-4" onSubmit={handleRegister} aria-busy={loading}>
        <label className="block space-y-2 text-sm font-medium text-slate-700">
          <span>Your name</span>
          <span className="relative block">
            <UserRound aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              className="h-11 w-full rounded-md border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-950 shadow-sm outline-none transition focus-visible:border-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-600/10"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Your name"
              required
            />
          </span>
        </label>
        <label className="block space-y-2 text-sm font-medium text-slate-700">
          <span>Email address</span>
          <span className="relative block">
            <Mail aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              className="h-11 w-full rounded-md border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-950 shadow-sm outline-none transition focus-visible:border-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-600/10"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              required
            />
          </span>
        </label>
        <label className="block space-y-2 text-sm font-medium text-slate-700">
          <span>Password</span>
          <span className="relative block">
            <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              className="h-11 w-full rounded-md border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-950 shadow-sm outline-none transition focus-visible:border-emerald-600 focus-visible:ring-4 focus-visible:ring-emerald-600/10"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              minLength={8}
              required
            />
          </span>
        </label>
        {error && (
          <p
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}
        <Button className="mt-2 h-11 w-full text-sm" type="submit" disabled={loading}>
          <UserPlus aria-hidden="true" />
          {loading ? "Creating account..." : "Create account"}
        </Button>
      </form>
      <p className="mt-7 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          className="font-semibold text-emerald-700 underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-emerald-600"
          href={loginHref}
        >
          Sign in
        </Link>
      </p>
    </AuthPanel>
  );
}
