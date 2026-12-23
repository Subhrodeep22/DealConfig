"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function McpEndpointCard({ mcpUrl }: { mcpUrl: string }) {
  const [copied, setCopied] = useState(false);

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(mcpUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
        Remote MCP endpoint (Streamable HTTP)
      </p>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
        <code className="flex-1 overflow-x-auto rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-[#0F172A]">
          {mcpUrl}
        </code>
        <button
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
          onClick={() => void copyUrl()}
          type="button"
        >
          {copied ? (
            <Check aria-hidden="true" className="size-3.5 text-[#059669]" />
          ) : (
            <Copy aria-hidden="true" className="size-3.5" />
          )}
          {copied ? "Copied URL" : "Copy MCP URL"}
        </button>
      </div>
    </div>
  );
}
