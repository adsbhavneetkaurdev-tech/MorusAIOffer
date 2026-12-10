/**
 * PRIZE INVENTORY — the one place to change what can be won.
 *
 * - `quantity`  how many of this prize exist for the night
 * - `codePrefix` goes into the gift code: MORUS-<codePrefix>-XXXX
 * - `label`     the full, official prize name (admin dashboard, CSV export)
 * - `headline`  the huge gold text on the reveal screen
 * - `short`     compact pill text ("3 months free")
 * - `pill`      text on the projector prize pills
 *
 * Copy rule: always "AI Agent", never "AI assistant". Product name: Morus AI.
 */

export type PrizeId = "jackpot" | "6m" | "3m" | "1m";

export interface Prize {
  id: PrizeId;
  quantity: number;
  codePrefix: string;
  label: string;
  headline: string;
  short: string;
  pill: string;
  isJackpot: boolean;
}

export const PRIZES: Prize[] = [
  {
    id: "jackpot",
    quantity: 1,
    codePrefix: "1Y",
    label: "1 Full Year FREE: AI-ready Website + AI Agent",
    headline: "1 Full Year",
    short: "1 full year free",
    pill: "1 year",
    isJackpot: true,
  },
  {
    id: "6m",
    quantity: 20,
    codePrefix: "6M",
    label: "6 Months FREE: AI-ready Website + AI Agent",
    headline: "6 Months",
    short: "6 months free",
    pill: "6 months",
    isJackpot: false,
  },
  {
    id: "3m",
    quantity: 30,
    codePrefix: "3M",
    label: "3 Months FREE: AI-ready Website + AI Agent",
    headline: "3 Months",
    short: "3 months free",
    pill: "3 months",
    isJackpot: false,
  },
  {
    id: "1m",
    quantity: 50,
    codePrefix: "1M",
    label: "1 Month FREE: AI-ready Website + AI Agent",
    headline: "1 Month",
    short: "1 month free",
    pill: "1 month",
    isJackpot: false,
  },
];

/** The Nth unique device to unwrap gets the jackpot (env JACKPOT_POSITION overrides). */
export const DEFAULT_JACKPOT_POSITION = 7;

/**
 * Given to everyone once the limited inventory (20/30/50) is used up,
 * so nobody ever leaves empty-handed. The fallback has no cap.
 */
export const FALLBACK_PRIZE_ID: PrizeId = "1m";

export function getPrize(id: PrizeId): Prize {
  const p = PRIZES.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown prize id: ${id}`);
  return p;
}

export const JACKPOT_PRIZE = PRIZES.find((p) => p.isJackpot)!;

/* -------------------------------------------------------------------------- */
/*  BONUS GIFTS                                                               */
/* -------------------------------------------------------------------------- */
/**
 * Extra offers on top of the Morus AI prize. Everyone always gets exactly one
 * Morus AI prize (above); a lucky few ALSO get one bonus gift.
 *
 * Bonuses are spread evenly across the whole drop (not all to the first
 * people): each unwrap has a chance of  bonusesLeft / guestsStillExpected,
 * using EXPECTED_GUESTS (env, default 120). If more people show up than
 * expected, the remaining bonuses go to the next unwraps. Max one bonus each.
 */
import type { SponsorLogoId } from "./brand";

export type BonusId = "appraisal" | "lawyer" | "inspection";

export interface BonusGift {
  id: BonusId;
  quantity: number;
  /** code: GIFT-<codePrefix>-XXXX */
  codePrefix: string;
  /** full name (admin dashboard, CSV export) */
  label: string;
  /** big line on the reveal card */
  title: string;
  /** one-line explanation under the title */
  detail: string;
  /** short name on the projector screen */
  short: string;
  /** who provides it */
  sponsor: string;
  /** partner logo (lib/brand.ts SPONSOR_LOGOS) */
  logo: SponsorLogoId;
}

export const BONUS_GIFTS: BonusGift[] = [
  {
    id: "appraisal",
    quantity: 3,
    codePrefix: "AP",
    label: "Appraisal fee paid by Brar Mortgages",
    title: "Your next client's appraisal fee, paid",
    detail: "Bring your next client to Brar Mortgages and we'll pay the appraisal fee.",
    short: "Appraisal fee paid",
    sponsor: "Brar Mortgages",
    logo: "brar",
  },
  {
    id: "lawyer",
    quantity: 3,
    codePrefix: "LF",
    label: "50% off lawyer fees, courtesy of Brar Mortgages",
    title: "50% off lawyer fees",
    detail: "Half off the legal fees on your client's next deal.",
    short: "50% off lawyer fees",
    sponsor: "Courtesy of Brar Mortgages",
    logo: "brar",
  },
  {
    id: "inspection",
    quantity: 3,
    codePrefix: "GI",
    label: "50% off a Goodwill Inspections home inspection",
    title: "50% off a home inspection",
    detail: "Half off a home inspection with Goodwill Inspections.",
    short: "50% off a home inspection",
    sponsor: "Goodwill Inspections",
    logo: "goodwill",
  },
];

export const BONUS_CODE_BRAND = "GIFT";
export const DEFAULT_EXPECTED_GUESTS = 120;
export const TOTAL_BONUSES = BONUS_GIFTS.reduce((s, b) => s + b.quantity, 0);

/**
 * Wording the host can change live from /admin (stored in the database,
 * kept across Resets). Everything else about a bonus stays in this file.
 */
export const EDITABLE_OFFER_FIELDS = ["short", "title", "detail", "sponsor", "label"] as const;
export type EditableOfferField = (typeof EDITABLE_OFFER_FIELDS)[number];
export type OfferCopy = Pick<BonusGift, "id" | EditableOfferField>;
export type OfferOverrides = Partial<Record<BonusId, Partial<Record<EditableOfferField, string>>>>;

export const OFFER_FIELD_LIMITS: Record<EditableOfferField, number> = {
  short: 40,
  title: 70,
  detail: 160,
  sponsor: 60,
  label: 100,
};

export function defaultOffers(): OfferCopy[] {
  return BONUS_GIFTS.map(({ id, short, title, detail, sponsor, label }) => ({ id, short, title, detail, sponsor, label }));
}

/** Defaults + saved edits. Blank fields fall back to the default. */
export function mergeOffers(overrides: OfferOverrides | null | undefined): OfferCopy[] {
  return defaultOffers().map((d) => {
    const o = overrides?.[d.id] ?? {};
    const out = { ...d };
    for (const f of EDITABLE_OFFER_FIELDS) {
      const v = o[f];
      if (typeof v === "string" && v.trim()) out[f] = v.trim().slice(0, OFFER_FIELD_LIMITS[f]);
    }
    return out;
  });
}

/** A bonus with live wording applied (used by every screen). */
export function bonusWithCopy(id: BonusId, offers: OfferCopy[] | null | undefined): BonusGift {
  const base = getBonus(id);
  const copy = offers?.find((o) => o.id === id);
  return copy ? { ...base, ...copy } : base;
}

export function getBonus(id: BonusId): BonusGift {
  const b = BONUS_GIFTS.find((x) => x.id === id);
  if (!b) throw new Error(`Unknown bonus id: ${id}`);
  return b;
}
