/**
 * DROP SETTINGS — editable live from /admin (stored in the database, kept
 * across Resets). Built-in defaults come from lib/prizes.ts and env vars.
 *
 *  - countdownMinutes   length of the countdown when Start is pressed
 *  - jackpotPosition    the Nth person to unwrap gets the jackpot
 *  - expectedGuests     spreads the bonus gifts across the night
 *  - prizes[id]         quantity + wording of each Morus AI prize
 *  - bonusQty[id]       how many of each bonus gift exist
 *
 * Safe for the browser (no env access here: server code passes env defaults in).
 */
import { BONUS_GIFTS, PRIZES, type BonusId, type Prize, type PrizeId } from "./prizes";

export const PRIZE_COPY_FIELDS = ["headline", "short", "pill", "label"] as const;
export type PrizeCopyField = (typeof PRIZE_COPY_FIELDS)[number];

export const PRIZE_FIELD_LIMITS: Record<PrizeCopyField, number> = {
  headline: 24,
  short: 40,
  pill: 24,
  label: 100,
};

/** A prize as the screens show it (defaults + host's edits). */
export interface PrizeInfo {
  id: PrizeId;
  isJackpot: boolean;
  quantity: number;
  headline: string;
  short: string;
  pill: string;
  label: string;
}

export interface DropSettings {
  countdownMinutes: number;
  jackpotPosition: number;
  expectedGuests: number;
  prizes: PrizeInfo[];
  bonusQty: Record<BonusId, number>;
}

/** What is stored: only the fields the host changed. */
export interface SettingsOverrides {
  countdownMinutes?: number;
  jackpotPosition?: number;
  expectedGuests?: number;
  prizes?: Partial<Record<PrizeId, Partial<Record<PrizeCopyField, string>> & { quantity?: number }>>;
  bonusQty?: Partial<Record<BonusId, number>>;
}

export interface EnvDefaults {
  countdownSeconds: number;
  jackpotPosition: number;
  expectedGuests: number;
}

export const LIMITS = {
  countdownMinutes: [1, 120],
  jackpotPosition: [1, 10000],
  expectedGuests: [1, 10000],
  quantity: [0, 10000],
} as const;

const clampInt = (v: unknown, [min, max]: readonly [number, number], fallback: number) => {
  const n = typeof v === "number" ? v : Number.NaN;
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};

export function defaultSettings(env: EnvDefaults): DropSettings {
  return {
    countdownMinutes: Math.max(1, Math.min(120, Math.round(env.countdownSeconds / 60))),
    jackpotPosition: env.jackpotPosition,
    expectedGuests: env.expectedGuests,
    prizes: PRIZES.map((p) => ({
      id: p.id,
      isJackpot: p.isJackpot,
      quantity: p.quantity,
      headline: p.headline,
      short: p.short,
      pill: p.pill,
      label: p.label,
    })),
    bonusQty: Object.fromEntries(BONUS_GIFTS.map((b) => [b.id, b.quantity])) as Record<BonusId, number>,
  };
}

/** Defaults + saved edits. Anything invalid or blank falls back to the default. */
export function mergeSettings(env: EnvDefaults, o: SettingsOverrides | null | undefined): DropSettings {
  const d = defaultSettings(env);
  if (!o) return d;
  return {
    countdownMinutes: clampInt(o.countdownMinutes, LIMITS.countdownMinutes, d.countdownMinutes),
    jackpotPosition: clampInt(o.jackpotPosition, LIMITS.jackpotPosition, d.jackpotPosition),
    expectedGuests: clampInt(o.expectedGuests, LIMITS.expectedGuests, d.expectedGuests),
    prizes: d.prizes.map((p) => {
      const e = o.prizes?.[p.id] ?? {};
      const out = { ...p, quantity: clampInt(e.quantity, LIMITS.quantity, p.quantity) };
      for (const f of PRIZE_COPY_FIELDS) {
        const v = e[f];
        if (typeof v === "string" && v.trim()) out[f] = v.trim().slice(0, PRIZE_FIELD_LIMITS[f]);
      }
      return out;
    }),
    bonusQty: Object.fromEntries(
      BONUS_GIFTS.map((b) => [b.id, clampInt(o.bonusQty?.[b.id], LIMITS.quantity, d.bonusQty[b.id])]),
    ) as Record<BonusId, number>,
  };
}

/** Keeps only what differs from the defaults (so future default changes still apply). */
export function diffSettings(env: EnvDefaults, s: DropSettings): SettingsOverrides {
  const d = defaultSettings(env);
  const out: SettingsOverrides = {};
  if (s.countdownMinutes !== d.countdownMinutes) out.countdownMinutes = s.countdownMinutes;
  if (s.jackpotPosition !== d.jackpotPosition) out.jackpotPosition = s.jackpotPosition;
  if (s.expectedGuests !== d.expectedGuests) out.expectedGuests = s.expectedGuests;
  for (const p of s.prizes) {
    const dp = d.prizes.find((x) => x.id === p.id);
    if (!dp) continue;
    const e: Partial<Record<PrizeCopyField, string>> & { quantity?: number } = {};
    if (p.quantity !== dp.quantity) e.quantity = p.quantity;
    for (const f of PRIZE_COPY_FIELDS) if (p[f] !== dp[f]) e[f] = p[f];
    if (Object.keys(e).length) (out.prizes ??= {})[p.id] = e;
  }
  for (const b of BONUS_GIFTS) {
    if (s.bonusQty[b.id] !== d.bonusQty[b.id]) (out.bonusQty ??= {})[b.id] = s.bonusQty[b.id];
  }
  return out;
}

export const totalBonuses = (s: Pick<DropSettings, "bonusQty">) =>
  Object.values(s.bonusQty).reduce((a, b) => a + b, 0);

/** A prize with live wording applied (used by every screen). */
export function prizeWithCopy(id: PrizeId, prizes: PrizeInfo[] | null | undefined): Prize {
  const base = PRIZES.find((p) => p.id === id)!;
  const live = prizes?.find((p) => p.id === id);
  return live ? { ...base, ...live } : base;
}
