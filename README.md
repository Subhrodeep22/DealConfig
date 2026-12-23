# DealConfig

Interactive commercial proposal platform for agencies and consultancies. The
application uses Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Better
Auth, Prisma, and Neon PostgreSQL. MCP clients can manage proposals through an
OAuth-protected remote server; all proposal content and reasoning are supplied
by the external MCP client. DealConfig does not call AI model APIs.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment template:

   ```bash
   copy .env.example .env
   ```

3. Configure a Neon PostgreSQL connection and a unique Better Auth secret:

   ```text
   DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
   BETTER_AUTH_SECRET=<long-random-secret>
   BETTER_AUTH_URL=http://localhost:3000
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

   For production, set both URL values to the same canonical HTTPS application
   origin, for example `https://proposals.example.com`. `NEXT_PUBLIC_APP_URL`
   determines the MCP resource identifier (`/api/mcp`), and production requests
   are rejected if this origin is not HTTPS. Keep `BETTER_AUTH_SECRET` private
   and use the same value across the application's server instances.

4. Generate the Prisma client and apply migrations:

   ```bash
   npm run prisma:generate
   npx prisma migrate deploy
   ```

5. Start the application:

   ```bash
   npm run dev
   ```

Open `http://localhost:3000`.

## MCP server

The remote MCP endpoint is `https://<your-domain>/api/mcp` (locally:
`http://localhost:3000/api/mcp`). It uses the official MCP TypeScript server SDK
with Streamable HTTP and per-request server instances; it does not depend on
serverless in-memory session affinity. Better Auth provides OAuth 2.1 discovery,
authorization-code and PKCE flows, resource-bound access tokens, and a DealConfig
consent page. CIMD client metadata is supported; unauthenticated dynamic client
registration is disabled.

The endpoint accepts authenticated requests only. Tokens must be issued for the
exact MCP resource URL and include the `mcp:proposals` scope. The authenticated
Better Auth subject is used as the seller ID; ownership is enforced in every
proposal query. The MCP tools are:

- `create_proposal` creates a DRAFT proposal and its CREATED activity record.
- `list_proposals` lists only the signed-in seller's proposals.
- `get_proposal` retrieves a proposal by its DealConfig ID, with cross-account
  access reported as not found.
- `update_proposal` updates an owned draft; published and accepted proposals
  cannot be edited.
- `publish_proposal` validates commercial details and returns the customer's
  public proposal URL.

Tool monetary inputs are decimal strings in major currency units (for example,
`"1000.00"` INR means 1,000 rupees, not 100,000 paise). Responses label stored
values as integer minor currency units. Supported currencies are AED, AUD, BHD,
CAD, EUR, GBP, INR, JPY, KWD, SGD, and USD.

### Proposal lifecycle APIs

Authenticated seller endpoints use the Better Auth browser session and apply
seller ownership checks:

- `GET /api/proposals` and `POST /api/proposals`
- `GET /api/proposals/{id}` and `PATCH /api/proposals/{id}`
- `POST /api/proposals/{id}/publish`

Public customer endpoints use the unguessable published proposal slug and do
not require a DealConfig account:

- `GET /api/public/{slug}`
- `POST /api/public/{slug}/accept`
- `POST /api/public/{slug}/view`
- Customer page: `/p/{slug}`

The public acceptance request supplies the customer's name and email, selected
add-on IDs, and an optional maintenance plan ID. Prices and totals are always
recalculated from the stored proposal. One-time totals remain separate from
monthly or yearly maintenance charges. Acceptance stores a commercial
acknowledgement snapshot; it is not an electronic signature.

Publishing requires a client name or company, seller company, project
description, at least one scope item, positive base price, supported currency,
and commercial terms. Published proposals are immutable.
Phase 3 uses the existing proposal, response, and activity schema, so it
requires no new database migration.

### Local MCP testing

1. Apply migrations and start the app as described above.
2. Run `npm test` to verify proposal validation, ownership filters, and MCP tool
   discovery/invocation with the official MCP client SDK.
3. For an authenticated interactive check, start the official MCP Inspector:

   ```bash
   npx @modelcontextprotocol/inspector
   ```

   Choose Streamable HTTP and enter `http://localhost:3000/api/mcp`. Complete
   the OAuth sign-in and consent flow in the browser, then list or call the
   proposal tools. Local OAuth is intended for local development only.

4. To verify the lifecycle through an authenticated MCP client, create a draft
   with all required publication details, then call `update_proposal` if
   needed and `publish_proposal` with its returned proposal ID. Open the
   returned public URL in a browser to review options and submit acceptance.
5. An unauthenticated endpoint request should return HTTP 401 with OAuth
   protected-resource metadata:

   ```powershell
   curl.exe -i -X POST http://localhost:3000/api/mcp `
     -H "Content-Type: application/json" `
     -d "{}"
   ```

### Vercel deployment

1. Import the repository into Vercel and select the Next.js framework preset.
2. Configure these environment variables for the Production environment:
   - `DATABASE_URL`: Neon PostgreSQL connection string with TLS enabled.
   - `BETTER_AUTH_SECRET`: a unique cryptographically random secret.
   - `BETTER_AUTH_URL`: the canonical HTTPS origin, for example
     `https://proposals.example.com`.
   - `NEXT_PUBLIC_APP_URL`: the same canonical HTTPS origin without a path,
     for example `https://proposals.example.com`.
3. Apply the additive Prisma migrations to the intended Neon database before
   sending production traffic:

   ```bash
   npx prisma migrate deploy
   ```

4. Deploy the application. Confirm the production domain is used consistently
   for Better Auth's issuer and the MCP resource URL. Do not expose
   `DATABASE_URL` or `BETTER_AUTH_SECRET` to client-side code.

The deployment instructions prepare the project for Vercel; no external
deployment has been performed by this task.

### Claude custom connector

In Claude's connector settings, add a custom remote MCP connector with the
Streamable HTTP server URL `https://<your-domain>/api/mcp`. Start the connection
and complete the DealConfig OAuth sign-in and consent screens when prompted.
Ask Claude to create a complete draft proposal, update it with
`update_proposal` if needed, and publish it with `publish_proposal`. Open the
public URL returned by the tool to review and accept the proposal as a customer.
Claude performs proposal reasoning externally; DealConfig does not call AI
model APIs.

## Verification

```bash
npm run typecheck
npm run lint
npm run test
npm run prisma:validate
npm run prisma:generate
npm audit
npm run build
```
