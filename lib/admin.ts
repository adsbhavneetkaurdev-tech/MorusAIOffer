/**
 * Admin data: everything the /admin dashboard shows and the CSV export.
 * Host-key protected (see requireHost). Leads are stored ONLY in the gift
 * store (Redis on Vercel) and leave it only through this dashboard / CSV.
 */
import { envDefaults, isValidHostKey } from "./config";
import { BONUS_GIFTS, defaultOffers, type OfferCopy } from "./prizes";
import { loadSettings, sessionPayload } from "./sessionResponse";
import { defaultSettings, prizeWithCopy, totalBonuses, type DropSettings } from "./settings";
import type { GiftStore } from "./store";
import type { SessionResponse } from "./types";

export function hostKeyFrom(req: Request): string | null {
  return req.headers.get("x-host-key") ?? new URL(req.url).searchParams.get("hostKey");
}

export function requireHost(req: Request): boolean {
  return isValidHostKey(hostKeyFrom(req));
}

export interface AdminLead {
  claimedAt: string;
  position: number | null;
  name: string;
  email: string;
  company: string;
  phone: string;
  prizeLabel: string;
  code: string;
  bonusLabel: string;
  bonusCode: string;
  consent: boolean;
}

export interface AdminUnclaimed {
  unwrappedAt: string;
  position: number;
  prizeLabel: string;
  bonusLabel: string;
}

export interface InventoryRow {
  id: string;
  label: string;
  quantity: number;
  given: number;
  left: number;
  /** given beyond the quantity (only the fallback prize can do this) */
  extra: number;
}

export interface AdminSummary {
  session: SessionResponse;
  totals: { unwrapped: number; claimed: number; unclaimed: number; bonusesGiven: number; bonusesTotal: number };
  prizes: InventoryRow[];
  bonuses: InventoryRow[];
  /** live wording of each bonus offer + the built-in defaults (for "Restore default") */
  offers: OfferCopy[];
  defaultOffers: OfferCopy[];
  /** timer, jackpot rule, quantities, Morus AI prize wording (+ originals for "Restore defaults") */
  settings: DropSettings;
  defaultSettings: DropSettings;
  leads: AdminLead[];
  unclaimed: AdminUnclaimed[];
  generatedAt: string;
}

function row(id: string, label: string, quantity: number, given: number): InventoryRow {
  return { id, label, quantity, given, left: Math.max(0, quantity - given), extra: Math.max(0, given - quantity) };
}

export async function buildSummary(store: GiftStore): Promise<AdminSummary> {
  const [snap, unwraps, claims, settings] = await Promise.all([
    store.snapshot(),
    store.listUnwraps(),
    store.listClaims(),
    loadSettings(store),
  ]);
  const session = await sessionPayload(store, snap);
  const prizeLabel = (id: Parameters<typeof prizeWithCopy>[0]) => prizeWithCopy(id, settings.prizes).label;
  const offerLabel = (id: string) => session.offers.find((o) => o.id === id)?.label ?? id;
  const byDevice = new Map(unwraps.map((u) => [u.deviceId, u]));
  const claimed = new Set(claims.map((c) => c.deviceId));

  const given: Record<string, number> = {};
  for (const u of unwraps) {
    given[u.prizeId] = (given[u.prizeId] ?? 0) + 1;
    if (u.bonusId) given[`b:${u.bonusId}`] = (given[`b:${u.bonusId}`] ?? 0) + 1;
  }

  const leads: AdminLead[] = claims
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((c) => ({
      claimedAt: c.createdAt.toISOString(),
      position: byDevice.get(c.deviceId)?.position ?? null,
      name: c.name,
      email: c.email,
      company: c.company,
      phone: c.phone,
      prizeLabel: prizeLabel(c.prizeId),
      code: c.code,
      bonusLabel: c.bonusId ? offerLabel(c.bonusId) : "",
      bonusCode: c.bonusCode ?? "",
      consent: c.consent,
    }));

  const unclaimed: AdminUnclaimed[] = unwraps
    .filter((u) => !claimed.has(u.deviceId))
    .sort((a, b) => a.position - b.position)
    .map((u) => ({
      unwrappedAt: u.createdAt.toISOString(),
      position: u.position,
      prizeLabel: prizeLabel(u.prizeId),
      bonusLabel: u.bonusId ? offerLabel(u.bonusId) : "",
    }));

  const bonusesGiven = unwraps.filter((u) => u.bonusId).length;
  return {
    session,
    totals: {
      unwrapped: unwraps.length,
      claimed: claims.length,
      unclaimed: unclaimed.length,
      bonusesGiven,
      bonusesTotal: totalBonuses(settings),
    },
    prizes: settings.prizes.map((p) => row(p.id, p.label, p.quantity, given[p.id] ?? 0)),
    bonuses: BONUS_GIFTS.map((b) => row(b.id, offerLabel(b.id), settings.bonusQty[b.id], given[`b:${b.id}`] ?? 0)),
    offers: session.offers,
    defaultOffers: defaultOffers(),
    settings,
    defaultSettings: defaultSettings(envDefaults()),
    leads,
    unclaimed,
    generatedAt: new Date().toISOString(),
  };
}

/** Cells starting with = + - @ are prefixed so spreadsheets never run them as formulas. */
function cell(v: string) {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function leadsToCsv(leads: AdminLead[]): string {
  const header = [
    "claimed_at", "unwrap_position", "name", "email", "company", "phone",
    "prize", "gift_code", "bonus_gift", "bonus_code", "consent_to_contact",
  ];
  const lines = [
    header.join(","),
    ...[...leads].reverse().map((l) =>
      [
        l.claimedAt, String(l.position ?? ""), l.name, l.email, l.company, l.phone,
        l.prizeLabel, l.code, l.bonusLabel, l.bonusCode, l.consent ? "yes" : "no",
      ].map(cell).join(","),
    ),
  ];
  // BOM so Excel opens accented names correctly.
  return "﻿" + lines.join("\r\n") + "\r\n";
}
