"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { LockKeyhole, LogIn, Mail } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { loginSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { AuthPanel } from "@/components/auth/auth-panel";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const registrationQuery = searchParams.toString();
  const registrationHref = registrationQuery
    ? `/register?${registrationQuery}`
    : "/register";
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const form = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({
      email: form.get("email"),
      password: form.get("password"),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid login details.");
      return;
    }

    setLoading(true);
    const result = await authClient.signIn.email({
      email: parsed.data.email,
      password: parsed.data.password,
      callbackURL: "/dashboard",
    });
    setLoading(false);

    if (result.error) {
      setError(result.error.message ?? "Unable to sign in.");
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
      title="Welcome back"
      description="Sign in to manage your proposals."
    >
      <form className="space-y-5" onSubmit={handleSubmit} aria-busy={loading}>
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
              autoComplete="current-password"
              placeholder="Enter your password"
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
        <Button className="h-11 w-full text-sm" type="submit" disabled={loading}>
          <LogIn aria-hidden="true" />
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>
      <p className="mt-7 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
        New to DealConfig?{" "}
        <Link
          className="font-semibold text-emerald-700 underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-emerald-600"
          href={registrationHref}
        >
          Create an account
        </Link>
      </p>
    </AuthPanel>
  );
}
