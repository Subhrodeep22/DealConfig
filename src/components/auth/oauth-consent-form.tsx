"use client";

import { useState } from "react";
import { Check, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

type OAuthConsentFormProps = {
  clientId: string;
  scopes: string[];
};

export function OAuthConsentForm({ clientId, scopes }: OAuthConsentFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function respond(accept: boolean) {
    setError(null);
    setLoading(true);
    try {
      const result = await authClient.$fetch("/oauth2/consent", {
        method: "POST",
        body: { accept },
      });

      if (result.error) {
        setError("We couldn't process this authorization request. Try again.");
        return;
      }

      const data: unknown = result.data;
      const redirectUrl =
        typeof data === "object" &&
        data !== null &&
        "url" in data &&
        typeof data.url === "string"
          ? data.url
          : null;
      if (!redirectUrl) {
        setError("The authorization server returned an invalid response.");
        return;
      }

      window.location.assign(redirectUrl);
    } catch {
      setError("The authorization service is unavailable. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex size-12 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
        <ShieldCheck aria-hidden="true" className="size-6" />
      </div>
      <p className="text-sm font-semibold text-emerald-700">DealConfig access</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">
        Authorize this MCP client?
      </h1>
      <p className="mt-3 text-sm leading-6 text-slate-600">
        The client identified as{" "}
        <span className="break-all font-medium text-slate-900">{clientId}</span>{" "}
        is requesting access to your DealConfig account.
      </p>
      <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Requested permissions
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-700">
          {scopes.map((scope) => (
            <li className="flex items-start gap-2" key={scope}>
              <Check
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-emerald-700"
              />
              <span>
                {scope === "mcp:proposals"
                  ? "Create, list, and view your commercial proposals"
                  : scope === "offline_access"
                    ? "Maintain access until you revoke it"
                    : scope}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {error && (
        <p
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button
          className="h-10"
          disabled={loading}
          onClick={() => void respond(false)}
          type="button"
          variant="outline"
        >
          <X aria-hidden="true" />
          Deny
        </Button>
        <Button
          className="h-10"
          disabled={loading}
          onClick={() => void respond(true)}
          type="button"
        >
          <Check aria-hidden="true" />
          {loading ? "Processing..." : "Authorize"}
        </Button>
      </div>
      <p className="mt-5 text-xs leading-5 text-slate-500">
        You can revoke this access from your account at any time.
      </p>
    </section>
  );
}
