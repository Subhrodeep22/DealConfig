import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { OAuthConsentForm } from "@/components/auth/oauth-consent-form";
import { getServerSession } from "@/lib/session";

type ConsentPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function OAuthConsentPage({
  searchParams,
}: ConsentPageProps) {
  const query = await searchParams;
  const session = await getServerSession();
  if (!session) {
    const queryParams = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === "string") {
        queryParams.set(key, value);
      } else if (Array.isArray(value)) {
        value.forEach((item) => queryParams.append(key, item));
      }
    }
    const queryString = queryParams.toString();
    redirect(`/login${queryString ? `?${queryString}` : ""}`);
  }

  const clientId = typeof query.client_id === "string" ? query.client_id : "";
  const scope = typeof query.scope === "string" ? query.scope : "";
  const code = typeof query.code === "string" ? query.code : "";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="mb-8">
        <BrandMark />
      </div>
      {clientId && code ? (
        <OAuthConsentForm
          clientId={clientId}
          scopes={scope.split(/\s+/).filter(Boolean)}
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
