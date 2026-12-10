/**
 * ============================================================================
 *  GIFT STORE — the persistence layer
 * ============================================================================
 *
 *  Every API route talks to `getStore()` and nothing else.
 *
 *  - Upstash Redis env vars present  -> RedisGiftStore (lib/store-redis.ts).
 *    Shared by every Vercel instance, atomic. USE THIS FOR THE EVENT.
 *  - Otherwise                       -> MemoryGiftStore (below), for local dev.
 *
 *  WHY THIS MATTERS: Vercel runs your API as several short-lived serverless
 *  instances. An in-memory store gives each instance its OWN countdown and
 *  inventory, so phones see the drop start/stop on its own, claims fail with
 *  "couldn't find a gift", and two instances could each hand out a jackpot.
 *
 *  TODO(dev): to move to Postgres instead, implement `GiftStore` (see README
 *  "For the developer") and return it from getStore().
 * ============================================================================
 */
import { randomUUID } from "crypto";
import { pickBonus, pickPrize, type BonusIssued, type IssuedCounts } from "./allocate";
import { generateBonusCode, generateGiftCode } from "./code";
import { getBonus, getPrize, type BonusId, type OfferOverrides, type PrizeId } from "./prizes";
import type { SettingsOverrides } from "./settings";
import { createRedisStoreFromEnv } from "./store-redis";

/** Custom logo uploaded from /admin (a data: URL, kept across Resets). */
export interface StoredLogo {
  dataUrl: string;
  updatedAt: number;
}

export interface SessionRecord {
  id: string;
  /** null until the host presses Start */
  startedAt: Date | null;
  endsAt: Date | null;
}

export interface UnwrapRecord {
  sessionId: string;
  deviceId: string;
  prizeId: PrizeId;
  /** Extra Brar Mortgages / partner offer, or null */
  bonusId: BonusId | null;
  position: number;
  createdAt: Date;
}

export interface ClaimRecord {
  sessionId: string;
  deviceId: string;
  prizeId: PrizeId;
  code: string;
  bonusId: BonusId | null;
  bonusCode: string | null;
  name: string;
  email: string;
  company: string;
  phone: string;
  consent: boolean;
  consentText: string;
  createdAt: Date;
}

export interface SessionStats {
  unwrapCount: number;
  jackpotUnwrapped: boolean;
  bonusCount: number;
}

export interface SessionSnapshot {
  session: SessionRecord;
  stats: SessionStats;
}

export type UnwrapOutcome =
  | { ok: true; unwrap: UnwrapRecord; existingClaim?: ClaimRecord }
  | { ok: false; reason: "not_started" | "closed" };

export type ClaimOutcome =
  | { ok: true; claim: ClaimRecord; alreadyClaimed: boolean }
  | { ok: false; reason: "no_gift" };

export interface ClaimInput {
  deviceId: string;
  name: string;
  email: string;
  company: string;
  phone: string;
  consent: boolean;
  consentText: string;
}

export interface AllocationConfig {
  jackpotPosition: number;
  expectedGuests: number;
  prizeQty: Record<PrizeId, number>;
  bonusQty: Record<BonusId, number>;
}

export interface GiftStore {
  readonly kind: "memory" | "redis";
  /** Current session + counters in one read (creates a "waiting" session if none). */
  snapshot(): Promise<SessionSnapshot>;
  /** Host pressed Start. Leaves a running countdown alone unless restart=true. */
  startSession(durationSeconds: number, now: Date, restart: boolean): Promise<SessionSnapshot>;
  /** Host pressed "End now": closes a running countdown immediately. */
  endSession(now: Date): Promise<SessionSnapshot>;
  /** Adds time to a running countdown (negative ms shortens it, never below now). */
  extendSession(now: Date, ms: number): Promise<SessionSnapshot>;
  /** Rehearsal reset: new session, empty unwraps (= full inventory). Old claims are archived. */
  resetSession(): Promise<SessionSnapshot>;
  /** ATOMIC. Same device -> same result. New devices rejected before Start / after endsAt. */
  unwrap(deviceId: string, now: Date, cfg: AllocationConfig): Promise<UnwrapOutcome>;
  /** ATOMIC. Idempotent per device: a second claim returns the first codes. */
  claim(input: ClaimInput, now: Date): Promise<ClaimOutcome>;
  listClaims(): Promise<ClaimRecord[]>;
  /** Every unwrap this round, claimed or not (admin dashboard). */
  listUnwraps(): Promise<UnwrapRecord[]>;
  /** Host's edits to the bonus-offer wording (NOT cleared by Reset). */
  getOfferOverrides(): Promise<OfferOverrides>;
  setOfferOverrides(o: OfferOverrides): Promise<void>;
  /** Timer / jackpot / quantities / prize wording edited in /admin (NOT cleared by Reset). */
  getSettings(): Promise<SettingsOverrides>;
  setSettings(o: SettingsOverrides): Promise<void>;
  /** Uploaded logo, or null for the built-in public/morus-logo.png. */
  getLogo(): Promise<StoredLogo | null>;
  /** Cheap check (no image data): 0 = built-in logo. Read on every poll. */
  getLogoVersion(): Promise<number>;
  setLogo(logo: StoredLogo | null): Promise<void>;
}

/* -------------------------------------------------------------------------- */
/*  In-memory store (local development only)                                  */
/* -------------------------------------------------------------------------- */

class MemoryGiftStore implements GiftStore {
  readonly kind = "memory" as const;
  private session: SessionRecord = { id: randomUUID(), startedAt: null, endsAt: null };
  private unwraps = new Map<string, UnwrapRecord>();
  private claims = new Map<string, ClaimRecord>();
  private codes = new Set<string>();
  private queue: Promise<unknown> = Promise.resolve();

  /** Stand-in for a transaction: serialises every write. */
  private lock<T>(fn: () => T): Promise<T> {
    const run = this.queue.then(fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private snap(): SessionSnapshot {
    let jackpotUnwrapped = false;
    let bonusCount = 0;
    for (const u of this.unwraps.values()) {
      if (getPrize(u.prizeId).isJackpot) jackpotUnwrapped = true;
      if (u.bonusId) bonusCount++;
    }
    return { session: { ...this.session }, stats: { unwrapCount: this.unwraps.size, jackpotUnwrapped, bonusCount } };
  }

  async snapshot() {
    return this.snap();
  }

  startSession(durationSeconds: number, now: Date, restart: boolean) {
    return this.lock(() => {
      const running = this.session.endsAt && now < this.session.endsAt;
      if (!running || restart) {
        this.session = { ...this.session, startedAt: now, endsAt: new Date(now.getTime() + durationSeconds * 1000) };
      }
      return this.snap();
    });
  }

  endSession(now: Date) {
    return this.lock(() => {
      if (this.session.endsAt && now < this.session.endsAt) this.session = { ...this.session, endsAt: now };
      return this.snap();
    });
  }

  extendSession(now: Date, ms: number) {
    return this.lock(() => {
      const ends = this.session.endsAt;
      if (ends && now < ends) {
        this.session = { ...this.session, endsAt: new Date(Math.max(now.getTime() + 1000, ends.getTime() + ms)) };
      }
      return this.snap();
    });
  }

  resetSession() {
    return this.lock(() => {
      this.session = { id: randomUUID(), startedAt: null, endsAt: null };
      this.unwraps.clear();
      this.claims.clear();
      this.codes.clear();
      return this.snap();
    });
  }

  unwrap(deviceId: string, now: Date, cfg: AllocationConfig) {
    return this.lock((): UnwrapOutcome => {
      const existing = this.unwraps.get(deviceId);
      if (existing) return { ok: true, unwrap: existing, existingClaim: this.claims.get(deviceId) };
      const { endsAt } = this.session;
      if (!endsAt) return { ok: false, reason: "not_started" };
      if (now >= endsAt) return { ok: false, reason: "closed" };

      const issued: IssuedCounts = {};
      const bonusIssued: BonusIssued = {};
      for (const u of this.unwraps.values()) {
        issued[u.prizeId] = (issued[u.prizeId] ?? 0) + 1;
        if (u.bonusId) bonusIssued[u.bonusId] = (bonusIssued[u.bonusId] ?? 0) + 1;
      }
      const position = this.unwraps.size + 1;
      const record: UnwrapRecord = {
        sessionId: this.session.id,
        deviceId,
        prizeId: pickPrize(position, issued, cfg.jackpotPosition, Math.random, cfg.prizeQty),
        bonusId: pickBonus(position, bonusIssued, cfg.expectedGuests, Math.random, cfg.bonusQty),
        position,
        createdAt: now,
      };
      this.unwraps.set(deviceId, record);
      return { ok: true, unwrap: record };
    });
  }

  claim(input: ClaimInput, now: Date) {
    return this.lock((): ClaimOutcome => {
      const unwrap = this.unwraps.get(input.deviceId);
      if (!unwrap) return { ok: false, reason: "no_gift" };
      const prior = this.claims.get(input.deviceId);
      if (prior) return { ok: true, claim: prior, alreadyClaimed: true };

      const unique = (gen: () => string) => {
        let c = gen();
        while (this.codes.has(c)) c = gen();
        this.codes.add(c);
        return c;
      };
      const claim: ClaimRecord = {
        ...input,
        sessionId: this.session.id,
        prizeId: unwrap.prizeId,
        code: unique(() => generateGiftCode(getPrize(unwrap.prizeId).codePrefix)),
        bonusId: unwrap.bonusId,
        bonusCode: unwrap.bonusId ? unique(() => generateBonusCode(getBonus(unwrap.bonusId!).codePrefix)) : null,
        createdAt: now,
      };
      this.claims.set(input.deviceId, claim);
      return { ok: true, claim, alreadyClaimed: false };
    });
  }

  async listClaims() {
    return [...this.claims.values()];
  }

  async listUnwraps() {
    return [...this.unwraps.values()];
  }

  private offerOverrides: OfferOverrides = {};
  async getOfferOverrides() {
    return this.offerOverrides;
  }
  async setOfferOverrides(o: OfferOverrides) {
    this.offerOverrides = o;
  }

  private settings: SettingsOverrides = {};
  async getSettings() {
    return this.settings;
  }
  async setSettings(o: SettingsOverrides) {
    this.settings = o;
  }

  private logo: StoredLogo | null = null;
  async getLogo() {
    return this.logo;
  }
  async setLogo(logo: StoredLogo | null) {
    this.logo = logo;
  }
  async getLogoVersion() {
    return this.logo?.updatedAt ?? 0;
  }
}

const g = globalThis as unknown as { __giftStore?: GiftStore };

export function getStore(): GiftStore {
  if (!g.__giftStore) g.__giftStore = createRedisStoreFromEnv() ?? new MemoryGiftStore();
  return g.__giftStore;
}
