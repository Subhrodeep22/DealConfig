import { createHash, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";

const enabled = process.env.RUN_NEON_INTEGRATION_TESTS === "1";

describe.runIf(enabled)("authenticated MCP integration", () => {
  it("rejects unauthenticated MCP requests with an OAuth resource challenge", async () => {
    const { POST } = await import("../src/app/api/mcp/route");
    const response = await POST(
      new Request("http://localhost:3000/api/mcp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "localhost:3000",
        },
        body: "{}",
      }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("www-authenticate")).toContain(
      "resource_metadata=",
    );
    expect(response.headers.get("www-authenticate")).toContain(
      "scope=\"mcp:proposals\"",
    );
  });

  it(
    "exchanges an OAuth authorization code and invokes an owner-scoped tool",
    async () => {
      const { Client, StreamableHTTPClientTransport } = await import(
        "@modelcontextprotocol/client"
      );
      const { auth } = await import("../src/lib/auth");
      const { validateOAuthConsentRequest } = await import(
        "../src/lib/oauth/consent-request"
      );
      const { POST } = await import("../src/app/api/mcp/route");
      const { mcpResourceUrl } = await import("../src/lib/mcp/config");
      const { prisma } = await import("../src/lib/prisma");

      const email = `mcp-oauth-${randomUUID()}@example.invalid`;
      const clientId = `https://client.example.test/metadata/${randomUUID()}`;
      const redirectUri = "http://localhost:3088/callback";
      const verifier = randomUUID() + randomUUID();
      const challenge = createHash("sha256")
        .update(verifier)
        .digest("base64url");
      let userId: string | undefined;

      try {
        await auth.$context;
        const resource = await prisma.oauthResource.findUnique({
          where: { identifier: mcpResourceUrl },
        });
        if (!resource) {
          throw new Error("OAuth resource registration failed.");
        }

        await prisma.oauthClient.create({
          data: {
            id: randomUUID(),
            clientId,
            scopes: ["mcp:proposals"],
            clientCredentialsScopes: [],
            contacts: [],
            redirectUris: [redirectUri],
            postLogoutRedirectUris: [],
            grantTypes: ["authorization_code", "refresh_token"],
            responseTypes: ["code"],
            requirePKCE: true,
            tokenEndpointAuthMethod: "none",
          },
        });
        await prisma.oauthClientResource.create({
          data: {
            id: randomUUID(),
            clientId,
            resourceId: mcpResourceUrl,
          },
        });

        const signup = await auth.handler(
          new Request("http://localhost:3000/api/auth/sign-up/email", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              name: "Temporary MCP OAuth Test",
              email,
              password: `Mcp-${randomUUID()}-LongPassword`,
            }),
          }),
        );
        expect(signup.status).toBe(200);
        const signupBody = await signup.json();
        const createdUserId: unknown =
          typeof signupBody === "object" && signupBody !== null
            ? signupBody.user?.id
            : undefined;
        if (typeof createdUserId !== "string") {
          throw new Error("OAuth test session could not be created.");
        }
        userId = createdUserId;
        const cookie = signup.headers.get("set-cookie")?.split(";")[0];
        if (!cookie) {
          throw new Error("OAuth test session could not be created.");
        }

        const authorizationUrl = new URL(
          "http://localhost:3000/api/auth/oauth2/authorize",
        );
        authorizationUrl.search = new URLSearchParams({
          response_type: "code",
          client_id: clientId,
          redirect_uri: redirectUri,
          scope: "mcp:proposals",
          resource: mcpResourceUrl,
          code_challenge: challenge,
          code_challenge_method: "S256",
        }).toString();
        const authorization = await auth.handler(
          new Request(authorizationUrl, {
            headers: {
              accept: "application/json",
              cookie,
            },
          }),
        );
        expect(authorization.status).toBe(200);
        const authorizationBody = await authorization.json();
        if (typeof authorizationBody.url !== "string") {
          throw new Error("OAuth authorization did not return a redirect URL.");
        }
        const consentUrl = new URL(
          authorizationBody.url,
          "http://localhost:3000",
        );
        expect(consentUrl.pathname).toBe("/oauth/consent");
        const consentParams = consentUrl.searchParams;
        expect(consentParams.has("code")).toBe(false);
        await expect(
          validateOAuthConsentRequest(
            consentParams,
            process.env.BETTER_AUTH_SECRET,
          ),
        ).resolves.toMatchObject({ valid: true, clientId });
        const signedNames = consentParams.getAll("ba_param");
        const oauthQuery = new URLSearchParams();
        for (const [key, value] of consentParams.entries()) {
          if (key === "sig" || key === "ba_param" || signedNames.includes(key)) {
            oauthQuery.append(key, value);
          }
        }
        const consentResponse = await auth.handler(
          new Request("http://localhost:3000/api/auth/oauth2/consent", {
            method: "POST",
            headers: {
              accept: "application/json",
              "content-type": "application/json",
              cookie,
            },
            body: JSON.stringify({
              accept: true,
              oauth_query: oauthQuery.toString(),
            }),
          }),
        );
        expect(consentResponse.status).toBe(200);
        const consentBody = await consentResponse.json();
        if (typeof consentBody.url !== "string") {
          throw new Error("OAuth consent did not return a redirect URL.");
        }
        const code = new URL(
          consentBody.url,
          "http://localhost:3000",
        ).searchParams.get("code");
        if (!code) {
          throw new Error("OAuth authorization code was not issued.");
        }

        const tokenResponse = await auth.handler(
          new Request("http://localhost:3000/api/auth/oauth2/token", {
            method: "POST",
            headers: {
              "content-type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
              grant_type: "authorization_code",
              client_id: clientId,
              code,
              redirect_uri: redirectUri,
              code_verifier: verifier,
            }),
          }),
        );
        expect(tokenResponse.status).toBe(200);
        const tokenBody = await tokenResponse.json();
        if (typeof tokenBody.access_token !== "string") {
          throw new Error("OAuth access token was not issued.");
        }

        const transport = new StreamableHTTPClientTransport(
          new URL("http://localhost:3000/api/mcp"),
          {
            authProvider: { token: async () => tokenBody.access_token },
            fetch: async (input, init) => {
              const request = new Request(input, init);
              const headers = new Headers(request.headers);
              headers.set("host", "localhost:3000");
              return POST(new Request(request, { headers }));
            },
          },
        );
        const client = new Client({
          name: "dealconfig-oauth-integration-test",
          version: "1.0.0",
        });
        await client.connect(transport);
        const { tools } = await client.listTools();
        expect(tools.map((tool) => tool.name)).toEqual([
          "create_proposal",
          "list_proposals",
          "get_proposal",
          "update_proposal",
          "publish_proposal",
        ]);
        const result = await client.callTool({
          name: "create_proposal",
          arguments: {
            title: "OAuth integration proposal",
            currency: "USD",
            basePrice: "75.00",
            scope: ["OAuth-authenticated test deliverable"],
          },
        });
        expect(result.isError).not.toBe(true);
        expect(result.structuredContent).toEqual(
          expect.objectContaining({ status: "DRAFT", basePriceMinorUnits: 7500 }),
        );
        const createContent: unknown = result.structuredContent;
        const proposalId =
          typeof createContent === "object" &&
          createContent !== null &&
          "proposalId" in createContent &&
          typeof createContent.proposalId === "string"
            ? createContent.proposalId
            : undefined;
        if (typeof proposalId !== "string") {
          throw new Error("MCP proposal creation did not return an ID.");
        }
        const updateResult = await client.callTool({
          name: "update_proposal",
          arguments: {
            proposalId,
            changes: {
              clientName: "OAuth test customer",
              clientCompany: "Temporary MCP Customer",
              sellerCompany: "Temporary MCP Seller",
              description: "An OAuth-authenticated lifecycle test.",
              terms: "Temporary test terms.",
            },
          },
        });
        expect(updateResult.isError).not.toBe(true);

        const publishResult = await client.callTool({
          name: "publish_proposal",
          arguments: { proposalId },
        });
        expect(publishResult.isError).not.toBe(true);
        expect(publishResult.structuredContent).toEqual(
          expect.objectContaining({
            proposalId,
            status: "PUBLISHED",
          }),
        );
        if (
          typeof publishResult.structuredContent !== "object" ||
          publishResult.structuredContent === null ||
          !("publicUrl" in publishResult.structuredContent) ||
          typeof publishResult.structuredContent.publicUrl !== "string" ||
          !publishResult.structuredContent.publicUrl.includes("/p/")
        ) {
          throw new Error("MCP publishing did not return a public URL.");
        }
        await client.close();
      } finally {
        await prisma.oauthClient.deleteMany({ where: { clientId } });
        if (userId) {
          await prisma.user.deleteMany({ where: { id: userId } });
        } else {
          await prisma.user.deleteMany({ where: { email } });
        }
      }
    },
    60_000,
  );
});
