const appUrlValue = process.env.NEXT_PUBLIC_APP_URL;

if (!appUrlValue) {
  throw new Error("NEXT_PUBLIC_APP_URL must be configured for MCP.");
}

const appUrl = new URL(appUrlValue);
if (
  appUrl.username ||
  appUrl.password ||
  appUrl.pathname !== "/" ||
  appUrl.search ||
  appUrl.hash ||
  !["http:", "https:"].includes(appUrl.protocol) ||
  (process.env.NODE_ENV === "production" && appUrl.protocol !== "https:")
) {
  throw new Error("NEXT_PUBLIC_APP_URL must be a public HTTPS origin in production.");
}

export const appOrigin = appUrl.origin;
export const mcpResourceUrl = new URL("/api/mcp", appUrl).toString();
