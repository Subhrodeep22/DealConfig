import {
  createMcpHandler,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
  localhostAllowedOrigins,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { requireMcpAuth } from "@better-auth/mcp";
import { auth } from "@/lib/auth";
import { appOrigin, mcpResourceUrl } from "@/lib/mcp/config";
import { createProposalMcpServer } from "@/lib/mcp/server";

export const runtime = "nodejs";

function getAllowedHostnames() {
  const hosts = new Set([new URL(appOrigin).hostname]);

  if (process.env.VERCEL_URL) {
    hosts.add(new URL(`https://${process.env.VERCEL_URL}`).hostname);
  }
  if (process.env.NODE_ENV !== "production") {
    localhostAllowedHostnames().forEach((host) => hosts.add(host));
  }

  return [...hosts];
}

function getAllowedOrigins() {
  const origins = new Set(getAllowedHostnames());
  origins.add("claude.ai");
  origins.add("www.claude.ai");
  if (process.env.NODE_ENV !== "production") {
    localhostAllowedOrigins().forEach((origin) => origins.add(origin));
  }

  return [...origins];
}

const protectedHandler = requireMcpAuth(
  auth,
  (request, accessTokenClaims) => {
    const userId = accessTokenClaims.sub;
    if (typeof userId !== "string" || !userId) {
      return Response.json(
        { error: "unauthorized" },
        { status: 401, headers: { "cache-control": "no-store" } },
      );
    }

    return createMcpHandler(
      () => createProposalMcpServer(userId),
      {
        legacy: "stateless",
        onerror: (error) => {
          console.error("MCP protocol request failed.", {
            errorType: error.name,
          });
        },
      },
    ).fetch(request);
  },
  {
    resource: mcpResourceUrl,
    requiredScopes: ["mcp:proposals"],
  },
);

export async function POST(request: Request) {
  const hostError = hostHeaderValidationResponse(request, getAllowedHostnames());
  if (hostError) {
    return hostError;
  }

  const originError = originValidationResponse(request, getAllowedOrigins());
  if (originError) {
    return originError;
  }

  return protectedHandler(request);
}
