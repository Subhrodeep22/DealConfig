import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { OAuthConsentForm } from "@/components/auth/oauth-consent-form";
import { validateOAuthConsentRequest } from "@/lib/oauth/consent-request";
import { getServerSession } from "@/lib/session";

type ConsentPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function OAuthConsentPage({
  searchParams,
}: ConsentPageProps) {
  const query = await searchParams;
  const requestParams = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string") {
      requestParams.set(key, value);
    } else if (Array.isArray(value)) {
      value.forEach((item) => requestParams.append(key, item));
    }
  }
  const consentRequest = await validateOAuthConsentRequest(
    requestParams,
    process.env.BETTER_AUTH_SECRET,
  );

  if (!consentRequest.valid) {
    console.warn("OAuth consent request rejected.", {
      reason: consentRequest.reason,
    });
  }

  const session = await getServerSession();
  if (!session && consentRequest.valid) {
    const queryString = requestParams.toString();
    redirect(`/login${queryString ? `?${queryString}` : ""}`);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="mb-8">
        <BrandMark />
      </div>
      {consentRequest.valid ? (
        <OAuthConsentForm
          clientId={consentRequest.clientId}
          scopes={consentRequest.scopes}
        />
      ) : (
        <section className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-semibold text-slate-950">
            Invalid authorization request
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            This request is incomplete or has expired. Start the connection
            again from your MCP client.
          </p>
        </section>
      )}
    </main>
  );
}
