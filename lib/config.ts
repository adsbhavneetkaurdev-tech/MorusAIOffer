/**
 * Server-side configuration. All values come from env vars (see .env.example).
 * Only import this from server code (route handlers / server components).
 */
import { DEFAULT_EXPECTED_GUESTS, DEFAULT_JACKPOT_POSITION } from "./prizes";

function int(v: string | undefined, fallback: number, min: number, max: number) {
  const n = Number.parseInt(v ?? "", 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export const serverConfig = {
  get hostKey(): string | null {
    const k = process.env.HOST_KEY?.trim();
    if (k) return k;
    // Convenience for local development only.
    return process.env.NODE_ENV === "production" ? null : "dev";
  },
  get jackpotPosition() {
    return int(process.env.JACKPOT_POSITION, DEFAULT_JACKPOT_POSITION, 1, 100000);
  },
  get expectedGuests() {
    return int(process.env.EXPECTED_GUESTS, DEFAULT_EXPECTED_GUESTS, 1, 100000);
  },
  get countdownSeconds() {
    return int(process.env.NEXT_PUBLIC_COUNTDOWN_SECONDS, 600, 10, 7200);
  },
  get claimGraceMs() {
    return int(process.env.CLAIM_GRACE_MINUTES, 30, 0, 24 * 60) * 60_000;
  },
};

/** Env-based defaults for the settings the host can change in /admin. */
export function envDefaults() {
  return {
    countdownSeconds: serverConfig.countdownSeconds,
    jackpotPosition: serverConfig.jackpotPosition,
    expectedGuests: serverConfig.expectedGuests,
  };
}

export const publicConfig = {
  get siteUrl() {
    return (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  },
  get bookingUrl() {
    return process.env.BOOKING_URL || "https://calendar.app.google/5RWsSL6BKcm3Wzxx6";
  },
  get contactEmail() {
    return process.env.CONTACT_EMAIL || "info@morusai.com";
  },
};

export interface PublicConfig {
  bookingUrl: string;
  contactEmail: string;
}

export function getPublicConfig(): PublicConfig {
  return { bookingUrl: publicConfig.bookingUrl, contactEmail: publicConfig.contactEmail };
}

/** Constant-time-ish comparison for the host key. */
export function isValidHostKey(key: unknown): boolean {
  const expected = serverConfig.hostKey;
  if (!expected || typeof key !== "string" || key.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
