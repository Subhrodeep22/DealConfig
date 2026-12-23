import { redirect } from "next/navigation";
import { CheckCircle2, Lock, Plug } from "lucide-react";
import { ExamplePromptsCard } from "@/components/integrations/example-prompts-card";
import { McpEndpointCard } from "@/components/integrations/mcp-endpoint-card";
import { mcpResourceUrl } from "@/lib/mcp/config";
import { getServerSession } from "@/lib/session";

const capabilities = [
  {
    name: "create_proposal",
    description:
      "Create a new draft proposal with scope, milestones, add-ons, maintenance plans, and currency.",
  },
  {
    name: "list_proposals",
    description:
      "List proposals in your DealConfig workspace, optionally filtered by status.",
  },
  {
    name: "get_proposal",
    description:
      "Retrieve full details for a proposal, including customer acceptance snapshots.",
  },
  {
    name: "update_proposal",
    description:
      "Modify an existing draft proposal before it is published.",
  },
  {
    name: "publish_proposal",
    description:
      "Validate commercial completeness, publish the draft, and return the public customer URL.",
  },
];

const examplePrompts = [
  "Create a commercial proposal for an e-commerce development project.",
  "List my draft proposals.",
  "Update the base price of my Acme Retail proposal.",
  "Publish my proposal and return the customer link.",
];

export default async function IntegrationsPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 sm:py-10">
      <div className="mb-8">
        <p className="text-sm font-medium text-[#059669]">Integrations</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#0F172A]">
          Connect Claude via MCP
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[#64748B]">
          Claude performs proposal drafting and commercial reasoning in your
          conversation. DealConfig stores the structured proposal, enforces
          pricing integrity, and manages publishing and customer acceptance.
        </p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-emerald-50 text-[#059669]">
              <Plug aria-hidden="true" className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Claude remote MCP connector
              </h2>
              <p className="mt-1 text-sm text-[#64748B]">
                Authenticated with OAuth 2.1, PKCE, CIMD, and resource-bound
                access tokens.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
            <Lock aria-hidden="true" className="size-3.5 text-[#059669]" />
            OAuth required per user
          </span>
        </div>

        <div className="mt-6 space-y-6">
          <McpEndpointCard mcpUrl={mcpResourceUrl} />

          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                1. Add the connector in Claude
              </h3>
              <ol className="mt-3 space-y-2.5 text-sm leading-6 text-slate-600">
                <li>1. Open Claude settings and navigate to Connectors.</li>
                <li>
                  2. Add a custom remote MCP connector using the Streamable HTTP
                  URL above.
                </li>
                <li>
                  3. Save the connector and start the connection flow when
                  prompted.
                </li>
              </ol>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                2. Authorize with DealConfig OAuth
              </h3>
              <ol className="mt-3 space-y-2.5 text-sm leading-6 text-slate-600">
                <li>
                  1. Sign in with your DealConfig account ({session.user.email})
                  when redirected.
                </li>
                <li>
                  2. Review and approve the <code className="font-mono text-xs text-slate-800">mcp:proposals</code> scope
                  on the consent screen.
                </li>
                <li>
                  3. Claude receives a scoped, resource-bound token tied to your
                  workspace.
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Available MCP tools
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Every tool enforces seller ownership on the server.
          </p>
          <ul className="mt-4 space-y-3">
            {capabilities.map((tool) => (
              <li
                className="flex items-start gap-2.5 rounded-md border border-slate-100 bg-slate-50/60 p-3"
                key={tool.name}
              >
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-[#059669]"
                />
                <div>
                  <p className="font-mono text-xs font-semibold text-[#0F172A]">
                    {tool.name}
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-[#64748B]">
                    {tool.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <ExamplePromptsCard prompts={examplePrompts} />
      </div>
    </main>
  );
}
