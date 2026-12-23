"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  Plus,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { ProposalStatusBadge } from "@/components/proposals/status-badge";
import {
  decimalStringToMinorUnits,
  formatMinorUnits,
  getCurrencyFractionDigits,
  minorUnitsToDecimalString,
} from "@/lib/format-currency";
import {
  supportedCurrencies,
  type ProposalCurrency,
} from "@/lib/services/proposal-currency";

export type EditorAddOn = {
  id: string;
  name: string;
  description: string;
  price: string;
};

export type EditorMaintenancePlan = {
  id: string;
  name: string;
  description: string;
  recurringPrice: string;
  billingPeriod: "MONTHLY" | "YEARLY";
};

export type EditorMilestone = {
  id: string;
  name: string;
  description: string;
  dueInDays: string;
};

export type ProposalEditorInitialData = {
  id?: string;
  slug?: string;
  status?: "DRAFT" | "PUBLISHED" | "ACCEPTED" | "EXPIRED";
  title: string;
  sellerCompany: string;
  clientCompany: string;
  clientName: string;
  clientEmail: string;
  description: string;
  currency: ProposalCurrency;
  basePrice: string;
  estimatedDuration: string;
  scope: string[];
  addOns: EditorAddOn[];
  maintenancePlans: EditorMaintenancePlan[];
  milestones: EditorMilestone[];
  terms: string;
  expiresAt: string;
};

type Props = {
  mode: "create" | "edit";
  initialData?: ProposalEditorInitialData;
};

function createKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function defaultEditorData(): ProposalEditorInitialData {
  return {
    title: "",
    sellerCompany: "",
    clientCompany: "",
    clientName: "",
    clientEmail: "",
    description: "",
    currency: "USD",
    basePrice: "0.00",
    estimatedDuration: "",
    scope: [""],
    addOns: [],
    maintenancePlans: [],
    milestones: [],
    terms: "",
    expiresAt: "",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function serializeFormState(data: {
  title: string;
  sellerCompany: string;
  clientCompany: string;
  clientName: string;
  clientEmail: string;
  description: string;
  currency: ProposalCurrency;
  basePrice: string;
  estimatedDuration: string;
  scope: { value: string }[];
  addOns: EditorAddOn[];
  maintenancePlans: EditorMaintenancePlan[];
  milestones: EditorMilestone[];
  terms: string;
  expiresAt: string;
}) {
  return JSON.stringify({
    title: data.title,
    sellerCompany: data.sellerCompany,
    clientCompany: data.clientCompany,
    clientName: data.clientName,
    clientEmail: data.clientEmail,
    description: data.description,
    currency: data.currency,
    basePrice: data.basePrice,
    estimatedDuration: data.estimatedDuration,
    scope: data.scope.map((item) => item.value),
    addOns: data.addOns.map((item) => ({
      name: item.name,
      description: item.description,
      price: item.price,
    })),
    maintenancePlans: data.maintenancePlans.map((item) => ({
      name: item.name,
      description: item.description,
      recurringPrice: item.recurringPrice,
      billingPeriod: item.billingPeriod,
    })),
    milestones: data.milestones.map((item) => ({
      name: item.name,
      description: item.description,
      dueInDays: item.dueInDays,
    })),
    terms: data.terms,
    expiresAt: data.expiresAt,
  });
}

export function ProposalEditor({ mode, initialData }: Props) {
  const router = useRouter();
  const seed = initialData ?? defaultEditorData();

  const [proposalId, setProposalId] = useState<string | undefined>(seed.id);
  const [title, setTitle] = useState(seed.title);
  const [sellerCompany, setSellerCompany] = useState(seed.sellerCompany);
  const [clientCompany, setClientCompany] = useState(seed.clientCompany);
  const [clientName, setClientName] = useState(seed.clientName);
  const [clientEmail, setClientEmail] = useState(seed.clientEmail);
  const [description, setDescription] = useState(seed.description);
  const [currency, setCurrency] = useState<ProposalCurrency>(seed.currency);
  const [basePrice, setBasePrice] = useState(seed.basePrice);
  const [estimatedDuration, setEstimatedDuration] = useState(
    seed.estimatedDuration,
  );
  const [scope, setScope] = useState<{ id: string; value: string }[]>(() =>
    seed.scope.length > 0
      ? seed.scope.map((value) => ({ id: createKey(), value }))
      : [{ id: createKey(), value: "" }],
  );
  const [addOns, setAddOns] = useState<EditorAddOn[]>(seed.addOns);
  const [maintenancePlans, setMaintenancePlans] = useState<
    EditorMaintenancePlan[]
  >(seed.maintenancePlans);
  const [milestones, setMilestones] = useState<EditorMilestone[]>(
    seed.milestones,
  );
  const [terms, setTerms] = useState(seed.terms);
  const [expiresAt, setExpiresAt] = useState(seed.expiresAt);

  const [savedSignature, setSavedSignature] = useState(() =>
    serializeFormState({
      title: seed.title,
      sellerCompany: seed.sellerCompany,
      clientCompany: seed.clientCompany,
      clientName: seed.clientName,
      clientEmail: seed.clientEmail,
      description: seed.description,
      currency: seed.currency,
      basePrice: seed.basePrice,
      estimatedDuration: seed.estimatedDuration,
      scope:
        seed.scope.length > 0
          ? seed.scope.map((value) => ({ value }))
          : [{ value: "" }],
      addOns: seed.addOns,
      maintenancePlans: seed.maintenancePlans,
      milestones: seed.milestones,
      terms: seed.terms,
      expiresAt: seed.expiresAt,
    }),
  );

  const currentSignature = serializeFormState({
    title,
    sellerCompany,
    clientCompany,
    clientName,
    clientEmail,
    description,
    currency,
    basePrice,
    estimatedDuration,
    scope,
    addOns,
    maintenancePlans,
    milestones,
    terms,
    expiresAt,
  });

  const hasUnsavedChanges = currentSignature !== savedSignature;

  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [confirmingPublish, setConfirmingPublish] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [missingPublishFields, setMissingPublishFields] = useState<string[]>(
    [],
  );
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [publishedResult, setPublishedResult] = useState<{
    id: string;
    publicUrl: string;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const fractionDigits = getCurrencyFractionDigits(currency);

  const basePriceMinorUnits = useMemo(
    () => decimalStringToMinorUnits(basePrice, currency),
    [basePrice, currency],
  );

  function handleCurrencyChange(nextCurrency: ProposalCurrency) {
    const currentBaseMinor = decimalStringToMinorUnits(basePrice, currency);
    if (currentBaseMinor !== null) {
      setBasePrice(minorUnitsToDecimalString(currentBaseMinor, nextCurrency));
    }
    setAddOns((items) =>
      items.map((item) => {
        const minor = decimalStringToMinorUnits(item.price, currency);
        return minor !== null
          ? { ...item, price: minorUnitsToDecimalString(minor, nextCurrency) }
          : item;
      }),
    );
    setMaintenancePlans((items) =>
      items.map((item) => {
        const minor = decimalStringToMinorUnits(item.recurringPrice, currency);
        return minor !== null
          ? {
              ...item,
              recurringPrice: minorUnitsToDecimalString(minor, nextCurrency),
            }
          : item;
      }),
    );
    setCurrency(nextCurrency);
  }

  function buildPayload() {
    const cleanedScope = scope
      .map((item) => item.value.trim())
      .filter((item) => item.length > 0);

    const payload: Record<string, unknown> = {
      title: title.trim(),
      currency,
      basePrice: basePrice.trim(),
      scope: cleanedScope,
      addOns: addOns.map((item) => ({
        name: item.name.trim(),
        ...(item.description.trim()
          ? { description: item.description.trim() }
          : {}),
        price: item.price.trim(),
      })),
      maintenancePlans: maintenancePlans.map((item) => ({
        name: item.name.trim(),
        ...(item.description.trim()
          ? { description: item.description.trim() }
          : {}),
        recurringPrice: item.recurringPrice.trim(),
        billingPeriod: item.billingPeriod,
      })),
      milestones: milestones.map((item) => {
        const due = item.dueInDays.trim();
        return {
          name: item.name.trim(),
          ...(item.description.trim()
            ? { description: item.description.trim() }
            : {}),
          ...(due ? { dueInDays: Number(due) } : {}),
        };
      }),
    };

    if (sellerCompany.trim() || mode === "edit") {
      payload.sellerCompany = sellerCompany.trim();
    }
    if (clientCompany.trim() || mode === "edit") {
      payload.clientCompany = clientCompany.trim();
    }
    if (clientName.trim() || mode === "edit") {
      payload.clientName = clientName.trim();
    }
    if (clientEmail.trim()) {
      payload.clientEmail = clientEmail.trim();
    }
    if (description.trim() || mode === "edit") {
      payload.description = description.trim();
    }
    if (estimatedDuration.trim() || mode === "edit") {
      payload.estimatedDuration = estimatedDuration.trim();
    }
    if (terms.trim() || mode === "edit") {
      payload.terms = terms.trim();
    }
    if (expiresAt.trim()) {
      const parsed = new Date(`${expiresAt.trim()}T23:59:59.000Z`);
      if (!Number.isNaN(parsed.getTime())) {
        payload.expiresAt = parsed.toISOString();
      } else {
        payload.expiresAt = expiresAt.trim();
      }
    }

    return payload;
  }

  function applyApiErrors(result: unknown) {
    if (!isRecord(result) || !isRecord(result.error)) {
      setFormError("Unable to save proposal. Please check your entries.");
      return;
    }

    const code = typeof result.error.code === "string" ? result.error.code : "";
    const message =
      typeof result.error.message === "string"
        ? result.error.message
        : "Unable to save proposal.";

    if (code === "NOT_PUBLISHABLE" && Array.isArray(result.error.details)) {
      setMissingPublishFields(
        result.error.details.filter(
          (item): item is string => typeof item === "string",
        ),
      );
      setFormError(message);
      return;
    }

    if (Array.isArray(result.error.details)) {
      const nextFieldErrors: Record<string, string> = {};
      for (const detail of result.error.details) {
        if (
          isRecord(detail) &&
          typeof detail.path === "string" &&
          typeof detail.message === "string"
        ) {
          if (!nextFieldErrors[detail.path]) {
            nextFieldErrors[detail.path] = detail.message;
          }
        }
      }
      setFieldErrors(nextFieldErrors);
    }

    setFormError(message);
  }

  async function saveDraft(): Promise<string | null> {
    setFormError(null);
    setMissingPublishFields([]);
    setSaveSuccess(null);
    setFieldErrors({});

    const nextClientErrors: Record<string, string> = {};
    if (!title.trim()) {
      nextClientErrors.title = "Proposal title is required.";
    }
    if (basePriceMinorUnits === null) {
      nextClientErrors.basePrice = `Enter a valid non-negative amount with up to ${fractionDigits} decimal places.`;
    }
    addOns.forEach((item, index) => {
      if (!item.name.trim()) {
        nextClientErrors[`addOns.${index}.name`] = "Add-on name is required.";
      }
      if (decimalStringToMinorUnits(item.price, currency) === null) {
        nextClientErrors[`addOns.${index}.price`] = `Enter a valid amount (max ${fractionDigits} decimals).`;
      }
    });
    maintenancePlans.forEach((item, index) => {
      if (!item.name.trim()) {
        nextClientErrors[`maintenancePlans.${index}.name`] =
          "Plan name is required.";
      }
      if (
        decimalStringToMinorUnits(item.recurringPrice, currency) === null
      ) {
        nextClientErrors[`maintenancePlans.${index}.recurringPrice`] = `Enter a valid amount (max ${fractionDigits} decimals).`;
      }
    });
    milestones.forEach((item, index) => {
      if (!item.name.trim()) {
        nextClientErrors[`milestones.${index}.name`] =
          "Milestone name is required.";
      }
      if (item.dueInDays.trim()) {
        const parsed = Number(item.dueInDays.trim());
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 3650) {
          nextClientErrors[`milestones.${index}.dueInDays`] =
            "Enter a whole number between 1 and 3650.";
        }
      }
    });

    if (Object.keys(nextClientErrors).length > 0) {
      setFieldErrors(nextClientErrors);
      setFormError("Please fix the highlighted fields before saving.");
      return null;
    }

    setSaving(true);
    try {
      const targetUrl = proposalId
        ? `/api/proposals/${encodeURIComponent(proposalId)}`
        : "/api/proposals";
      const method = proposalId ? "PATCH" : "POST";
      const response = await fetch(targetUrl, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        applyApiErrors(result);
        return null;
      }

      const returnedId =
        isRecord(result) &&
        isRecord(result.proposal) &&
        typeof result.proposal.id === "string"
          ? result.proposal.id
          : proposalId;

      setSavedSignature(currentSignature);
      setSaveSuccess("Draft saved.");

      if (!proposalId && returnedId) {
        setProposalId(returnedId);
        router.replace(`/dashboard/proposals/${returnedId}`);
      } else {
        router.refresh();
      }
      return returnedId ?? null;
    } catch {
      setFormError("Network error while saving draft. Please try again.");
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    setFormError(null);
    setMissingPublishFields([]);
    setSaveSuccess(null);

    let activeId: string | undefined = proposalId;
    if (!activeId || hasUnsavedChanges) {
      const savedId = await saveDraft();
      if (!savedId) {
        setConfirmingPublish(false);
        return;
      }
      activeId = savedId;
    }

    setPublishing(true);
    try {
      const response = await fetch(
        `/api/proposals/${encodeURIComponent(activeId)}/publish`,
        { method: "POST" },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        applyApiErrors(result);
        setConfirmingPublish(false);
        return;
      }

      const publicUrl =
        isRecord(result) &&
        isRecord(result.proposal) &&
        typeof result.proposal.publicUrl === "string"
          ? result.proposal.publicUrl
          : "";

      setConfirmingPublish(false);
      setPublishedResult({ id: activeId, publicUrl });
      router.refresh();
    } catch {
      setFormError("Network error while publishing proposal. Please try again.");
      setConfirmingPublish(false);
    } finally {
      setPublishing(false);
    }
  }

  async function copyPublishedUrl() {
    if (!publishedResult?.publicUrl) return;
    try {
      await navigator.clipboard.writeText(publishedResult.publicUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  }

  if (publishedResult) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-8">
        <section className="rounded-lg border border-emerald-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-start gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-emerald-50 text-[#059669]">
              <CheckCircle2 aria-hidden="true" className="size-6" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#059669]">
                Proposal published
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#0F172A]">
                {title || "Your proposal is live"}
              </h1>
              <p className="mt-1.5 text-sm leading-6 text-[#64748B]">
                Share this URL with your customer so they can review scope,
                configure optional add-ons or maintenance, and accept the
                proposal. Published proposals are immutable.
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-md border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">
              Customer proposal URL
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="flex-1 overflow-x-auto rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-[#0F172A]">
                {publishedResult.publicUrl}
              </code>
              <button
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100"
                onClick={() => void copyPublishedUrl()}
                type="button"
              >
                {copiedUrl ? (
                  <Check aria-hidden="true" className="size-3.5 text-[#059669]" />
                ) : (
                  <Copy aria-hidden="true" className="size-3.5" />
                )}
                {copiedUrl ? "Copied" : "Copy Link"}
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#059669] px-4 text-sm font-medium text-white hover:bg-emerald-700"
              href={publishedResult.publicUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              Open Customer View
              <ExternalLink aria-hidden="true" className="size-4" />
            </a>
            <button
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => router.refresh()}
              type="button"
            >
              View proposal details
            </button>
            <Link
              className="inline-flex h-10 items-center rounded-lg px-3 text-sm font-medium text-slate-600 hover:text-slate-950"
              href="/dashboard/proposals"
            >
              Back to proposals
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      <div className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
            href="/dashboard/proposals"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Back to proposals
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-[#0F172A]">
              {mode === "create" ? "Create proposal" : title || "Edit draft"}
            </h1>
            <ProposalStatusBadge status="DRAFT" />
            {hasUnsavedChanges && (
              <span className="text-xs font-medium text-amber-700">
                Unsaved changes
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
            disabled={saving || publishing}
            onClick={() => void saveDraft()}
            type="button"
          >
            {saving ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Save aria-hidden="true" className="size-4" />
            )}
            {saving ? "Saving..." : "Save Draft"}
          </button>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#059669] px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
            disabled={saving || publishing}
            onClick={() => setConfirmingPublish(true)}
            type="button"
          >
            <Send aria-hidden="true" className="size-4" />
            Publish Proposal
          </button>
        </div>
      </div>

      {confirmingPublish && (
        <div
          className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4"
          role="dialog"
          aria-label="Confirm proposal publication"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Lock
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-[#059669]"
              />
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Publish this proposal?
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Published proposals cannot be edited in this MVP. Any unsaved
                  changes will be saved first, and a public customer link will be
                  activated.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                disabled={publishing}
                onClick={() => setConfirmingPublish(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#059669] px-3.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                disabled={publishing}
                onClick={() => void handlePublish()}
                type="button"
              >
                {publishing && (
                  <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                )}
                {publishing ? "Publishing..." : "Confirm & Publish"}
              </button>
            </div>
          </div>
        </div>
      )}

      {formError && (
        <div
          className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-medium">{formError}</p>
              {missingPublishFields.length > 0 && (
                <ul className="mt-1.5 list-disc pl-4 text-xs">
                  {missingPublishFields.map((field) => (
                    <li key={field}>{field}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {saveSuccess && !formError && (
        <div
          className="mb-6 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          role="status"
        >
          <CheckCircle2 aria-hidden="true" className="size-4 text-[#059669]" />
          <span>{saveSuccess}</span>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-base font-semibold text-[#0F172A]">
              1. Parties &amp; overview
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Identify the proposal, your company, and the recipient.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="proposal-title"
                >
                  Proposal title
                </label>
                <input
                  className="mt-1.5 h-10 w-full rounded-md border border-slate-200 px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  id="proposal-title"
                  maxLength={160}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g., E-Commerce Platform Redesign"
                  value={title}
                />
                {fieldErrors.title && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
                )}
              </div>

              <div>
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="seller-company"
                >
                  Seller company
                </label>
                <input
                  className="mt-1.5 h-10 w-full rounded-md border border-slate-200 px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  id="seller-company"
                  maxLength={160}
                  onChange={(event) => setSellerCompany(event.target.value)}
                  placeholder="Your agency or company"
                  value={sellerCompany}
                />
              </div>

              <div>
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="client-company"
                >
                  Client company
                </label>
                <input
                  className="mt-1.5 h-10 w-full rounded-md border border-slate-200 px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  id="client-company"
                  maxLength={160}
                  onChange={(event) => setClientCompany(event.target.value)}
                  placeholder="Client organization"
                  value={clientCompany}
                />
              </div>

              <div>
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="client-name"
                >
                  Client contact name
                </label>
                <input
                  className="mt-1.5 h-10 w-full rounded-md border border-slate-200 px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  id="client-name"
                  maxLength={120}
                  onChange={(event) => setClientName(event.target.value)}
                  placeholder="Primary contact"
                  value={clientName}
                />
              </div>

              <div>
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="client-email"
                >
                  Client email
                </label>
                <input
                  className="mt-1.5 h-10 w-full rounded-md border border-slate-200 px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  id="client-email"
                  maxLength={254}
                  onChange={(event) => setClientEmail(event.target.value)}
                  placeholder="client@company.com"
                  type="email"
                  value={clientEmail}
                />
                {fieldErrors.clientEmail && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.clientEmail}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="proposal-description"
                >
                  Project description
                </label>
                <textarea
                  className="mt-1.5 min-h-[110px] w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  id="proposal-description"
                  maxLength={8000}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Summarize the project goals, context, and expected outcomes..."
                  value={description}
                />
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-base font-semibold text-[#0F172A]">
              2. Base pricing &amp; timeline
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Enter amounts in major currency units (e.g., 1000.00).
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="proposal-currency"
                >
                  Currency
                </label>
                <select
                  className="mt-1.5 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  id="proposal-currency"
                  onChange={(event) =>
                    handleCurrencyChange(event.target.value as ProposalCurrency)
                  }
                  value={currency}
                >
                  {supportedCurrencies.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="proposal-base-price"
                >
                  Base project price ({currency})
                </label>
                <input
                  className="mt-1.5 h-10 w-full rounded-md border border-slate-200 px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  id="proposal-base-price"
                  inputMode="decimal"
                  onChange={(event) => setBasePrice(event.target.value)}
                  placeholder={fractionDigits === 0 ? "10000" : "1000.00"}
                  value={basePrice}
                />
                {fieldErrors.basePrice && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.basePrice}
                  </p>
                )}
              </div>

              <div>
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="estimated-duration"
                >
                  Estimated duration
                </label>
                <input
                  className="mt-1.5 h-10 w-full rounded-md border border-slate-200 px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  id="estimated-duration"
                  maxLength={100}
                  onChange={(event) => setEstimatedDuration(event.target.value)}
                  placeholder="e.g., 6–8 weeks"
                  value={estimatedDuration}
                />
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  3. Scope &amp; deliverables
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  List the core deliverables included in the base project price.
                </p>
              </div>
              <button
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                onClick={() =>
                  setScope((items) => [...items, { id: createKey(), value: "" }])
                }
                type="button"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                Add deliverable
              </button>
            </div>
            <div className="mt-4 space-y-2.5">
              {scope.map((item, index) => (
                <div className="flex items-center gap-2" key={item.id}>
                  <input
                    aria-label={`Deliverable ${index + 1}`}
                    className="h-10 flex-1 rounded-md border border-slate-200 px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                    maxLength={500}
                    onChange={(event) => {
                      const next = event.target.value;
                      setScope((current) =>
                        current.map((entry) =>
                          entry.id === item.id ? { ...entry, value: next } : entry,
                        ),
                      );
                    }}
                    placeholder="e.g., Responsive storefront and checkout UI"
                    value={item.value}
                  />
                  <button
                    aria-label={`Remove deliverable ${index + 1}`}
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-red-600 disabled:opacity-40"
                    disabled={scope.length <= 1}
                    onClick={() =>
                      setScope((current) =>
                        current.filter((entry) => entry.id !== item.id),
                      )
                    }
                    type="button"
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  4. Optional one-time add-ons
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Customers can select zero or more add-ons when reviewing the
                  proposal.
                </p>
              </div>
              <button
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                onClick={() =>
                  setAddOns((items) => [
                    ...items,
                    {
                      id: createKey(),
                      name: "",
                      description: "",
                      price: fractionDigits === 0 ? "0" : "0.00",
                    },
                  ])
                }
                type="button"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                Add option
              </button>
            </div>
            {addOns.length === 0 ? (
              <p className="mt-4 rounded-md border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-[#64748B]">
                No optional add-ons configured.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {addOns.map((addOn, index) => (
                  <div
                    className="rounded-md border border-slate-200 bg-slate-50/50 p-4"
                    key={addOn.id}
                  >
                    <div className="grid gap-3 sm:grid-cols-[1fr_160px_auto]">
                      <div>
                        <label
                          className="block text-xs font-medium text-slate-700"
                          htmlFor={`addon-name-${addOn.id}`}
                        >
                          Add-on name
                        </label>
                        <input
                          className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
                          id={`addon-name-${addOn.id}`}
                          maxLength={120}
                          onChange={(event) =>
                            setAddOns((current) =>
                              current.map((entry) =>
                                entry.id === addOn.id
                                  ? { ...entry, name: event.target.value }
                                  : entry,
                              ),
                            )
                          }
                          placeholder="e.g., Analytics & tracking setup"
                          value={addOn.name}
                        />
                        {fieldErrors[`addOns.${index}.name`] && (
                          <p className="mt-1 text-xs text-red-600">
                            {fieldErrors[`addOns.${index}.name`]}
                          </p>
                        )}
                      </div>
                      <div>
                        <label
                          className="block text-xs font-medium text-slate-700"
                          htmlFor={`addon-price-${addOn.id}`}
                        >
                          Price ({currency})
                        </label>
                        <input
                          className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
                          id={`addon-price-${addOn.id}`}
                          inputMode="decimal"
                          onChange={(event) =>
                            setAddOns((current) =>
                              current.map((entry) =>
                                entry.id === addOn.id
                                  ? { ...entry, price: event.target.value }
                                  : entry,
                              ),
                            )
                          }
                          value={addOn.price}
                        />
                        {fieldErrors[`addOns.${index}.price`] && (
                          <p className="mt-1 text-xs text-red-600">
                            {fieldErrors[`addOns.${index}.price`]}
                          </p>
                        )}
                      </div>
                      <div className="flex items-end">
                        <button
                          aria-label={`Remove add-on ${index + 1}`}
                          className="inline-flex h-9 items-center justify-center rounded-md border border-slate-200 bg-white px-2.5 text-slate-500 hover:text-red-600"
                          onClick={() =>
                            setAddOns((current) =>
                              current.filter((entry) => entry.id !== addOn.id),
                            )
                          }
                          type="button"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3">
                      <label
                        className="block text-xs font-medium text-slate-700"
                        htmlFor={`addon-desc-${addOn.id}`}
                      >
                        Description (optional)
                      </label>
                      <input
                        className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
                        id={`addon-desc-${addOn.id}`}
                        maxLength={1000}
                        onChange={(event) =>
                          setAddOns((current) =>
                            current.map((entry) =>
                              entry.id === addOn.id
                                ? { ...entry, description: event.target.value }
                                : entry,
                            ),
                          )
                        }
                        placeholder="Brief explanation of what this add-on includes"
                        value={addOn.description}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  5. Optional recurring maintenance plans
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Customers may choose at most one plan. Recurring amounts stay
                  separate from one-time totals.
                </p>
              </div>
              <button
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                onClick={() =>
                  setMaintenancePlans((items) => [
                    ...items,
                    {
                      id: createKey(),
                      name: "",
                      description: "",
                      recurringPrice: fractionDigits === 0 ? "0" : "0.00",
                      billingPeriod: "MONTHLY",
                    },
                  ])
                }
                type="button"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                Add plan
              </button>
            </div>
            {maintenancePlans.length === 0 ? (
              <p className="mt-4 rounded-md border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-[#64748B]">
                No recurring maintenance plans configured.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {maintenancePlans.map((plan, index) => (
                  <div
                    className="rounded-md border border-slate-200 bg-slate-50/50 p-4"
                    key={plan.id}
                  >
                    <div className="grid gap-3 sm:grid-cols-[1fr_140px_130px_auto]">
                      <div>
                        <label
                          className="block text-xs font-medium text-slate-700"
                          htmlFor={`plan-name-${plan.id}`}
                        >
                          Plan name
                        </label>
                        <input
                          className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
                          id={`plan-name-${plan.id}`}
                          maxLength={120}
                          onChange={(event) =>
                            setMaintenancePlans((current) =>
                              current.map((entry) =>
                                entry.id === plan.id
                                  ? { ...entry, name: event.target.value }
                                  : entry,
                              ),
                            )
                          }
                          placeholder="e.g., Ongoing Care & Hosting"
                          value={plan.name}
                        />
                        {fieldErrors[`maintenancePlans.${index}.name`] && (
                          <p className="mt-1 text-xs text-red-600">
                            {fieldErrors[`maintenancePlans.${index}.name`]}
                          </p>
                        )}
                      </div>
                      <div>
                        <label
                          className="block text-xs font-medium text-slate-700"
                          htmlFor={`plan-price-${plan.id}`}
                        >
                          Amount ({currency})
                        </label>
                        <input
                          className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
                          id={`plan-price-${plan.id}`}
                          inputMode="decimal"
                          onChange={(event) =>
                            setMaintenancePlans((current) =>
                              current.map((entry) =>
                                entry.id === plan.id
                                  ? {
                                      ...entry,
                                      recurringPrice: event.target.value,
                                    }
                                  : entry,
                              ),
                            )
                          }
                          value={plan.recurringPrice}
                        />
                        {fieldErrors[
                          `maintenancePlans.${index}.recurringPrice`
                        ] && (
                          <p className="mt-1 text-xs text-red-600">
                            {
                              fieldErrors[
                                `maintenancePlans.${index}.recurringPrice`
                              ]
                            }
                          </p>
                        )}
                      </div>
                      <div>
                        <label
                          className="block text-xs font-medium text-slate-700"
                          htmlFor={`plan-period-${plan.id}`}
                        >
                          Billing period
                        </label>
                        <select
                          className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-sm text-[#0F172A]"
                          id={`plan-period-${plan.id}`}
                          onChange={(event) =>
                            setMaintenancePlans((current) =>
                              current.map((entry) =>
                                entry.id === plan.id
                                  ? {
                                      ...entry,
                                      billingPeriod: event.target.value as
                                        | "MONTHLY"
                                        | "YEARLY",
                                    }
                                  : entry,
                              ),
                            )
                          }
                          value={plan.billingPeriod}
                        >
                          <option value="MONTHLY">Monthly</option>
                          <option value="YEARLY">Yearly</option>
                        </select>
                      </div>
                      <div className="flex items-end">
                        <button
                          aria-label={`Remove plan ${index + 1}`}
                          className="inline-flex h-9 items-center justify-center rounded-md border border-slate-200 bg-white px-2.5 text-slate-500 hover:text-red-600"
                          onClick={() =>
                            setMaintenancePlans((current) =>
                              current.filter((entry) => entry.id !== plan.id),
                            )
                          }
                          type="button"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3">
                      <label
                        className="block text-xs font-medium text-slate-700"
                        htmlFor={`plan-desc-${plan.id}`}
                      >
                        Description (optional)
                      </label>
                      <input
                        className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
                        id={`plan-desc-${plan.id}`}
                        maxLength={1000}
                        onChange={(event) =>
                          setMaintenancePlans((current) =>
                            current.map((entry) =>
                              entry.id === plan.id
                                ? { ...entry, description: event.target.value }
                                : entry,
                            ),
                          )
                        }
                        placeholder="SLA, updates, or support hours included"
                        value={plan.description}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  6. Milestones
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Outline project stages and target completion days.
                </p>
              </div>
              <button
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                onClick={() =>
                  setMilestones((items) => [
                    ...items,
                    { id: createKey(), name: "", description: "", dueInDays: "" },
                  ])
                }
                type="button"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                Add milestone
              </button>
            </div>
            {milestones.length === 0 ? (
              <p className="mt-4 rounded-md border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-[#64748B]">
                No milestones added.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {milestones.map((milestone, index) => (
                  <div
                    className="rounded-md border border-slate-200 bg-slate-50/50 p-4"
                    key={milestone.id}
                  >
                    <div className="grid gap-3 sm:grid-cols-[1fr_140px_auto]">
                      <div>
                        <label
                          className="block text-xs font-medium text-slate-700"
                          htmlFor={`milestone-name-${milestone.id}`}
                        >
                          Milestone name
                        </label>
                        <input
                          className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
                          id={`milestone-name-${milestone.id}`}
                          maxLength={160}
                          onChange={(event) =>
                            setMilestones((current) =>
                              current.map((entry) =>
                                entry.id === milestone.id
                                  ? { ...entry, name: event.target.value }
                                  : entry,
                              ),
                            )
                          }
                          placeholder="e.g., Design approval"
                          value={milestone.name}
                        />
                        {fieldErrors[`milestones.${index}.name`] && (
                          <p className="mt-1 text-xs text-red-600">
                            {fieldErrors[`milestones.${index}.name`]}
                          </p>
                        )}
                      </div>
                      <div>
                        <label
                          className="block text-xs font-medium text-slate-700"
                          htmlFor={`milestone-days-${milestone.id}`}
                        >
                          Due in days
                        </label>
                        <input
                          className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
                          id={`milestone-days-${milestone.id}`}
                          inputMode="numeric"
                          onChange={(event) =>
                            setMilestones((current) =>
                              current.map((entry) =>
                                entry.id === milestone.id
                                  ? { ...entry, dueInDays: event.target.value }
                                  : entry,
                              ),
                            )
                          }
                          placeholder="e.g., 14"
                          value={milestone.dueInDays}
                        />
                        {fieldErrors[`milestones.${index}.dueInDays`] && (
                          <p className="mt-1 text-xs text-red-600">
                            {fieldErrors[`milestones.${index}.dueInDays`]}
                          </p>
                        )}
                      </div>
                      <div className="flex items-end">
                        <button
                          aria-label={`Remove milestone ${index + 1}`}
                          className="inline-flex h-9 items-center justify-center rounded-md border border-slate-200 bg-white px-2.5 text-slate-500 hover:text-red-600"
                          onClick={() =>
                            setMilestones((current) =>
                              current.filter(
                                (entry) => entry.id !== milestone.id,
                              ),
                            )
                          }
                          type="button"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3">
                      <label
                        className="block text-xs font-medium text-slate-700"
                        htmlFor={`milestone-desc-${milestone.id}`}
                      >
                        Description (optional)
                      </label>
                      <input
                        className="mt-1 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A]"
                        id={`milestone-desc-${milestone.id}`}
                        maxLength={1000}
                        onChange={(event) =>
                          setMilestones((current) =>
                            current.map((entry) =>
                              entry.id === milestone.id
                                ? { ...entry, description: event.target.value }
                                : entry,
                            ),
                          )
                        }
                        placeholder="Deliverables or payment trigger for this milestone"
                        value={milestone.description}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-base font-semibold text-[#0F172A]">
              7. Commercial terms &amp; validity
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="proposal-terms"
                >
                  Commercial terms
                </label>
                <textarea
                  className="mt-1.5 min-h-[110px] w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  id="proposal-terms"
                  maxLength={5000}
                  onChange={(event) => setTerms(event.target.value)}
                  placeholder="Payment schedule, revision policy, intellectual property transfer..."
                  value={terms}
                />
              </div>

              <div className="max-w-xs">
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="proposal-expiry"
                >
                  Expiry date (optional)
                </label>
                <input
                  className="mt-1.5 h-10 w-full rounded-md border border-slate-200 px-3 text-sm text-[#0F172A] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                  id="proposal-expiry"
                  onChange={(event) => setExpiresAt(event.target.value)}
                  type="date"
                  value={expiresAt}
                />
              </div>
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Commercial summary
              </h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {currency}
              </span>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs text-[#64748B]">Base project investment</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-[#0F172A]">
                  {basePriceMinorUnits !== null
                    ? formatMinorUnits(basePriceMinorUnits, currency)
                    : "Invalid amount"}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-700">
                  Optional add-ons ({addOns.length})
                </p>
                {addOns.length === 0 ? (
                  <p className="mt-1 text-xs text-[#64748B]">
                    None offered.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {addOns.map((addOn) => {
                      const minor = decimalStringToMinorUnits(
                        addOn.price,
                        currency,
                      );
                      return (
                        <li
                          className="flex items-center justify-between gap-2 text-xs text-slate-600"
                          key={addOn.id}
                        >
                          <span className="truncate">
                            {addOn.name.trim() || "Untitled add-on"}
                          </span>
                          <span className="shrink-0 font-medium text-slate-900">
                            {minor !== null
                              ? formatMinorUnits(minor, currency)
                              : "—"}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-700">
                  Optional maintenance plans ({maintenancePlans.length})
                </p>
                {maintenancePlans.length === 0 ? (
                  <p className="mt-1 text-xs text-[#64748B]">
                    None offered.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {maintenancePlans.map((plan) => {
                      const minor = decimalStringToMinorUnits(
                        plan.recurringPrice,
                        currency,
                      );
                      return (
                        <li
                          className="flex items-center justify-between gap-2 text-xs text-slate-600"
                          key={plan.id}
                        >
                          <span className="truncate">
                            {plan.name.trim() || "Untitled plan"}
                          </span>
                          <span className="shrink-0 font-medium text-slate-900">
                            {minor !== null
                              ? `${formatMinorUnits(minor, currency)}/${plan.billingPeriod === "MONTHLY" ? "mo" : "yr"}`
                              : "—"}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-[#64748B]">
                Optional add-ons and maintenance plans are selected by your
                customer on the public proposal. Published proposals cannot be
                edited in this MVP.
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
