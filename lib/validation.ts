import type { ClaimField } from "./types";

export const CONSENT_TEXT =
  "Yes, Morus AI and Brar Mortgages can contact me about my gift and related offers. I can unsubscribe anytime.";

export const DEVICE_ID_RE = /^[A-Za-z0-9-]{8,64}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function phoneDigits(v: string): string {
  return v.replace(/\D/g, "");
}

/** Accepts 10-digit North American numbers, optionally with a leading 1. */
export function isValidPhone(v: string): boolean {
  const d = phoneDigits(v);
  return d.length === 10 || (d.length === 11 && d.startsWith("1"));
}

/** "7805550123" -> "(780) 555-0123" (leaves anything else untouched). */
export function formatPhone(v: string): string {
  let d = phoneDigits(v);
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  if (d.length !== 10) return v.trim();
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

export interface ClaimValues {
  name: string;
  email: string;
  company: string;
  phone: string;
  consent: boolean;
}

/** Shared by the form (instant feedback) and the API route (source of truth). */
export function validateClaim(v: ClaimValues): Partial<Record<ClaimField, string>> {
  const errors: Partial<Record<ClaimField, string>> = {};
  if (v.name.trim().length < 2) errors.name = "Please enter your full name.";
  else if (v.name.length > 120) errors.name = "That name is a little long.";
  if (!EMAIL_RE.test(v.email.trim())) errors.email = "Please enter a valid email so we can reach you about your gift.";
  if (v.company.trim().length < 2) errors.company = "Please enter your brokerage or company.";
  else if (v.company.length > 160) errors.company = "That name is a little long.";
  if (!isValidPhone(v.phone)) errors.phone = "Please enter a 10-digit mobile number, like (780) 555-0123.";
  if (!v.consent) errors.consent = "Please tick the box so we can send you your gift.";
  return errors;
}
