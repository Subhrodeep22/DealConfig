import { describe, expect, it } from "vitest";

const enabled = process.env.RUN_NEON_INTEGRATION_TESTS === "1";

describe.runIf(enabled)("OAuth discovery integration", () => {
  it("serves protected-resource and authorization-server metadata", async () => {
    const { auth } = await import("../src/lib/auth");
    const resourceResponse = await auth.handler(
      new Request(
        "http://localhost:3000/.well-known/oauth-protected-resource/api/mcp",
      ),
    );
    const authorizationResponse = await auth.handler(
      new Request(
        "http://localhost:3000/.well-known/oauth-authorization-server/api/auth",
      ),
    );

    expect(resourceResponse.status).toBe(200);
    expect(authorizationResponse.status).toBe(200);

    const resourceMetadata = await resourceResponse.json();
    const authorizationMetadata = await authorizationResponse.json();
    expect(resourceMetadata.resource).toBe("http://localhost:3000/api/mcp");
    expect(resourceMetadata.authorization_servers).toContain(
      "http://localhost:3000/api/auth",
    );
    expect(authorizationMetadata.authorization_endpoint).toContain(
      "/api/auth/oauth2/authorize",
    );
    expect(authorizationMetadata.code_challenge_methods_supported).toContain(
      "S256",
    );
  });
});
