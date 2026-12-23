import { z } from "zod";

export const supportedCurrencies = [
  "AED",
  "AUD",
  "BHD",
  "CAD",
  "EUR",
  "GBP",
  "INR",
  "JPY",
  "KWD",
  "SGD",
  "USD",
] as const;

export const proposalCurrencySchema = z.enum(supportedCurrencies);
export const proposalStatusSchema = z.enum([
  "DRAFT",
  "PUBLISHED",
  "ACCEPTED",
  "EXPIRED",
]);
export type ProposalCurrency = z.infer<typeof proposalCurrencySchema>;

export const currencyFractionDigits: Record<ProposalCurrency, number> = {
  AED: 2,
  AUD: 2,
  BHD: 3,
  CAD: 2,
  EUR: 2,
  GBP: 2,
  INR: 2,
  JPY: 0,
  KWD: 3,
  SGD: 2,
  USD: 2,
};
