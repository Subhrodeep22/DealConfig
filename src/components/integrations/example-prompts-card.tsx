"use client";

import { useState } from "react";
import { Check, Copy, Terminal } from "lucide-react";

export function ExamplePromptsCard({ prompts }: { prompts: string[] }) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  async function copyPrompt(prompt: string, index: number) {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedIndex(index);
      setTimeout(() => {
        setCopiedIndex((current) => (current === index ? null : current));
      }, 2000);
    } catch {
      setCopiedIndex(null);
    }
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex items-center gap-2">
        <Terminal aria-hidden="true" className="size-4 text-[#059669]" />
        <h2 className="text-sm font-semibold text-[#0F172A]">
          Example prompts for Claude
        </h2>
      </div>
      <p className="mt-1 text-xs text-[#64748B]">
        Try these prompts in Claude after connecting your workspace.
      </p>
      <ul className="mt-4 space-y-2.5">
        {prompts.map((prompt, index) => (
          <li
            className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700"
            key={prompt}
          >
            <span>&ldquo;{prompt}&rdquo;</span>
            <button
              aria-label={`Copy prompt: ${prompt}`}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
              onClick={() => void copyPrompt(prompt, index)}
              type="button"
            >
              {copiedIndex === index ? (
                <Check aria-hidden="true" className="size-3 text-[#059669]" />
              ) : (
                <Copy aria-hidden="true" className="size-3" />
              )}
              {copiedIndex === index ? "Copied" : "Copy"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
