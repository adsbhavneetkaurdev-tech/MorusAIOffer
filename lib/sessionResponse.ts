import { envDefaults } from "./config";
import { statusOf } from "./session";
import { mergeOffers } from "./prizes";
import { mergeSettings, totalBonuses, type DropSettings } from "./settings";
import type { GiftStore, SessionSnapshot } from "./store";
import type { SessionResponse } from "./types";

/** Built-in defaults + whatever the host saved in /admin. */
export async function loadSettings(store: GiftStore): Promise<DropSettings> {
  return mergeSettings(envDefaults(), await store.getSettings().catch(() => ({})));
}

/** Builds GET /api/session's body (also returned by start/reset/admin actions). */
export async function sessionPayload(store: GiftStore, snap: SessionSnapshot, now = new Date()): Promise<SessionResponse> {
  const [overrides, settings, logo] = await Promise.all([
    store.getOfferOverrides(),
    loadSettings(store),
    store.getLogoVersion().catch(() => 0),
  ]);
  return {
    sessionId: snap.session.id,
    status: statusOf(snap.session, now),
    endsAt: snap.session.endsAt?.toISOString() ?? null,
    claimedCount: snap.stats.unwrapCount,
    jackpotUnwrapped: snap.stats.jackpotUnwrapped,
    bonusCount: snap.stats.bonusCount,
    bonusTotal: totalBonuses(settings),
    offers: mergeOffers(overrides),
    prizes: settings.prizes,
    countdownSeconds: settings.countdownMinutes * 60,
    logoVersion: logo,
    storeKind: store.kind,
    serverNow: now.getTime(),
  };
}
