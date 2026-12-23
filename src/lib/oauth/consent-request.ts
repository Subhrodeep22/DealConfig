import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";

export type OAuthConsentRequestFailure =
  | "missing_client_id"
  | "duplicate_client_id"
  | "duplicate_scope"
  | "missing_signature"
  | "duplicate_signature"
  | "missing_expiration"
  | "invalid_expiration"
  | "expired_request"
  | "missing_signed_parameters"
  | "unsigned_client_id"
  | "unsigned_scope"
  | "missing_auth_secret"
  | "invalid_signature";

export type OAuthConsentRequestResult =
  | {
      valid: true;
      clientId: string;
      scopes: string[];
    }
  | {
      valid: false;
      reason: OAuthConsentRequestFailure;
    };

export async function validateOAuthConsentRequest(
  params: URLSearchParams,
  secret: string | undefined,
): Promise<OAuthConsentRequestResult> {
  const clientIds = params.getAll("client_id");
  if (clientIds.length === 0) {
    return { valid: false, reason: "missing_client_id" };
  }
  if (clientIds.length !== 1) {
    return { valid: false, reason: "duplicate_client_id" };
  }
  if (!clientIds[0].trim()) {
    return { valid: false, reason: "missing_client_id" };
  }

  const signatures = params.getAll("sig");
  if (signatures.length === 0 || !signatures[0]) {
    return { valid: false, reason: "missing_signature" };
  }
  if (signatures.length !== 1) {
    return { valid: false, reason: "duplicate_signature" };
  }

  const expirations = params.getAll("exp");
  if (expirations.length === 0) {
    return { valid: false, reason: "missing_expiration" };
  }
  if (expirations.length !== 1) {
    return { valid: false, reason: "invalid_expiration" };
  }
  const expiration = Number(expirations[0]);
  if (!Number.isSafeInteger(expiration) || expiration <= 0) {
    return { valid: false, reason: "invalid_expiration" };
  }
  if (expiration * 1000 < Date.now()) {
    return { valid: false, reason: "expired_request" };
  }

  const signedParameterNames = params.getAll("ba_param");
  if (signedParameterNames.length === 0) {
    return { valid: false, reason: "missing_signed_parameters" };
  }
  if (!signedParameterNames.includes("client_id")) {
    return { valid: false, reason: "unsigned_client_id" };
  }
  if (params.has("scope") && !signedParameterNames.includes("scope")) {
    return { valid: false, reason: "unsigned_scope" };
  }
  if (params.getAll("scope").length > 1) {
    return { valid: false, reason: "duplicate_scope" };
  }
  if (!secret) {
    return { valid: false, reason: "missing_auth_secret" };
  }

  const signedQuery = new URLSearchParams();
  for (const [key, value] of params.entries()) {
    if (
      key === "sig" ||
      key === "ba_param" ||
      signedParameterNames.includes(key)
    ) {
      signedQuery.append(key, value);
    }
  }

  if (!(await verifyOAuthQueryParams(signedQuery.toString(), secret))) {
    return { valid: false, reason: "invalid_signature" };
  }

  const scope = params.get("scope") ?? "";
  return {
    valid: true,
    clientId: clientIds[0],
    scopes: scope.split(/\s+/).filter(Boolean),
  };
}
