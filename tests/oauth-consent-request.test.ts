import { describe, expect, it } from "vitest";
import { validateOAuthConsentRequest } from "../src/lib/oauth/consent-request";

describe("OAuth consent request validation", () => {
  it("rejects a request without a client identifier", async () => {
    const result = await validateOAuthConsentRequest(
      new URLSearchParams(),
      "test-secret",
    );

    expect(result).toEqual({ valid: false, reason: "missing_client_id" });
  });

  it("rejects an expired signed request", async () => {
    const params = new URLSearchParams({
      client_id: "https://client.example.test/metadata",
      sig: "not-a-valid-signature",
      exp: "1",
      ba_param: "client_id",
    });

    const result = await validateOAuthConsentRequest(params, "test-secret");

    expect(result).toEqual({ valid: false, reason: "expired_request" });
  });

  it("rejects unsigned client identifiers and invalid signatures", async () => {
    const unsignedClientId = new URLSearchParams({
      client_id: "https://client.example.test/metadata",
      sig: "not-a-valid-signature",
      exp: String(Math.floor(Date.now() / 1000) + 60),
      ba_param: "scope",
      scope: "mcp:proposals",
    });
    const invalidSignature = new URLSearchParams({
      client_id: "https://client.example.test/metadata",
      sig: "not-a-valid-signature",
      exp: String(Math.floor(Date.now() / 1000) + 60),
      ba_param: "client_id",
    });

    await expect(
      validateOAuthConsentRequest(unsignedClientId, "test-secret"),
    ).resolves.toEqual({ valid: false, reason: "unsigned_client_id" });
    await expect(
      validateOAuthConsentRequest(invalidSignature, "test-secret"),
    ).resolves.toEqual({ valid: false, reason: "invalid_signature" });
  });
});
