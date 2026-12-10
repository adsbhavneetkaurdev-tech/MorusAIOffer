import { statusOf } from "./session";
import type { GiftStore, SessionSnapshot } from "./store";
import { TOTAL_BONUSES, mergeOffers } from "./prizes";
import type { SessionResponse } from "./types";

/** Builds GET /api/session's body (also returned by start/reset). */
export async function sessionPayload(store: GiftStore, snap: SessionSnapshot, now = new Date()): Promise<SessionResponse> {
  const overrides = await store.getOfferOverrides();
  return {
    sessionId: snap.session.id,
    status: statusOf(snap.session, now),
    endsAt: snap.session.endsAt?.toISOString() ?? null,
    claimedCount: snap.stats.unwrapCount,
    jackpotUnwrapped: snap.stats.jackpotUnwrapped,
    bonusCount: snap.stats.bonusCount,
    bonusTotal: TOTAL_BONUSES,
    offers: mergeOffers(overrides),
    storeKind: store.kind,
    serverNow: now.getTime(),
  };
}
