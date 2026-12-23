import {
  currencyFractionDigits,
  proposalCurrencySchema,
  type ProposalCurrency,
} from "@/lib/services/proposal-currency";

const MAX_MINOR_UNITS = BigInt(2_147_483_647);
const DECIMAL_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

export function getCurrencyFractionDigits(currency: string): number {
  const parsed = proposalCurrencySchema.safeParse(currency);
  if (parsed.success) {
    return currencyFractionDigits[parsed.data];
  }
  return (
    new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2
  );
}

export function formatMinorUnits(
  amountMinorUnits: number,
  currency: string,
): string {
  const digits = getCurrencyFractionDigits(currency);
  const divisor = 10 ** digits;
  const isWholeAmount = digits > 0 && amountMinorUnits % divisor === 0;
  const locale = currency === "INR" ? "en-IN" : "en";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: isWholeAmount ? 0 : digits,
    maximumFractionDigits: isWholeAmount ? 0 : digits,
  }).format(amountMinorUnits / divisor);
}

export function minorUnitsToDecimalString(
  amountMinorUnits: number,
  currency: ProposalCurrency,
): string {
  const digits = currencyFractionDigits[currency];
  const safe = Math.max(0, Math.trunc(amountMinorUnits));
  if (digits === 0) {
    return String(safe);
  }
  const padded = String(safe).padStart(digits + 1, "0");
  const whole = padded.slice(0, -digits);
  const fraction = padded.slice(-digits);
  return `${whole}.${fraction}`;
}

export function decimalStringToMinorUnits(
  amount: string,
  currency: ProposalCurrency,
): number | null {
  const trimmed = amount.trim();
  if (!DECIMAL_PATTERN.test(trimmed)) {
    return null;
  }
  const [whole, fraction = ""] = trimmed.split(".");
  const digits = currencyFractionDigits[currency];
  if (fraction.length > digits) {
    return null;
  }
  const minor =
    BigInt(whole) * BigInt(10) ** BigInt(digits) +
    BigInt(fraction.padEnd(digits, "0") || "0");
  if (minor > MAX_MINOR_UNITS) {
    return null;
  }
  return Number(minor);
}
