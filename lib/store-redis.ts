/**
 * Shared, atomic GiftStore on Redis (Upstash, free tier is plenty).
 *
 * Every state change runs as ONE Lua script, and Redis runs scripts one at a
 * time, so 100 phones tapping in the same second still get exactly one
 * jackpot and never overdraw a prize. All Vercel instances share it, so the
 * countdown is identical everywhere.
 *
 * Env (either pair works; the Vercel "Upstash for Redis" integration sets KV_*):
 *   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
 *   KV_REST_API_URL        + KV_REST_API_TOKEN
 *   GIFT_DROP_KEY_PREFIX   (optional, default "giftdrop")
 *
 * The allocation logic in UNWRAP mirrors pickPrize()/pickBonus() in
 * lib/allocate.ts: if you change the rules, change both.
 */
import { randomUUID } from "crypto";
import { Redis } from "@upstash/redis";
import { randomSuffix } from "./code";
import { BONUS_CODE_BRAND, BONUS_GIFTS, FALLBACK_PRIZE_ID, PRIZES, type BonusId, type OfferOverrides, type PrizeId } from "./prizes";
import type {
  AllocationConfig,
  ClaimInput,
  ClaimOutcome,
  ClaimRecord,
  GiftStore,
  SessionSnapshot,
  StoredLogo,
  UnwrapOutcome,
  UnwrapRecord,
} from "./store";
import type { SettingsOverrides } from "./settings";

/** Minimal client surface, so tests can run the same code on a local redis-server. */
export interface RedisLike {
  eval(script: string, keys: string[], args: string[]): Promise<unknown>;
  hvals(key: string): Promise<string[]>;
  exists(key: string): Promise<number>;
  rename(from: string, to: string): Promise<unknown>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<unknown>;
  del(key: string): Promise<unknown>;
}

const PRELUDE = `
local function ensure(newId)
  if redis.call('EXISTS', KEYS[1]) == 0 then redis.call('HSET', KEYS[1], 'id', newId) end
end
local function state()
  local s = redis.call('HMGET', KEYS[1], 'id', 'startedAt', 'endsAt')
  return { s[1] or '', s[2] or '', s[3] or '', redis.call('HLEN', KEYS[2]),
    redis.call('HGET', KEYS[3], 'jackpotIssued') or '0', redis.call('HGET', KEYS[3], 'bonusTotal') or '0' }
end
`;

const STATE = `${PRELUDE}
ensure(ARGV[1])
return state()`;

const START = `${PRELUDE}
ensure(ARGV[1])
local now = tonumber(ARGV[2])
local ends = tonumber(redis.call('HGET', KEYS[1], 'endsAt') or '')
if (not ends) or now >= ends or ARGV[4] == '1' then
  redis.call('HSET', KEYS[1], 'startedAt', ARGV[2], 'endsAt', string.format('%.0f', now + tonumber(ARGV[3])))
end
return state()`;

// ARGV: newId, now, 'end' | 'extend', ms
const ADJUST = `${PRELUDE}
ensure(ARGV[1])
local now = tonumber(ARGV[2])
local ends = tonumber(redis.call('HGET', KEYS[1], 'endsAt') or '')
if ends and now < ends then
  local nextEnds = now
  if ARGV[3] == 'extend' then nextEnds = math.max(now + 1000, ends + tonumber(ARGV[4])) end
  redis.call('HSET', KEYS[1], 'endsAt', string.format('%.0f', nextEnds))
end
return state()`;

const RESET = `${PRELUDE}
redis.call('DEL', KEYS[1], KEYS[2], KEYS[3], KEYS[4], KEYS[5])
ensure(ARGV[1])
return state()`;

const UNWRAP = `${PRELUDE}
ensure(ARGV[1])
local now = tonumber(ARGV[2])
local dev = ARGV[3]
local existing = redis.call('HGET', KEYS[2], dev)
if existing then return { 'existing', existing, redis.call('HGET', KEYS[4], dev) or '' } end
local ends = tonumber(redis.call('HGET', KEYS[1], 'endsAt') or '')
if not ends then return { 'not_started' } end
if now >= ends then return { 'closed' } end

local position = redis.call('HLEN', KEYS[2]) + 1
local prizes = cjson.decode(ARGV[5])
local bonuses = cjson.decode(ARGV[6])
local function issued(f) return tonumber(redis.call('HGET', KEYS[3], f) or '0') end

-- 1. jackpot at the configured position
local prize = nil
local isJackpot = false
for _, p in ipairs(prizes) do
  if p.j and position == tonumber(ARGV[4]) and p.q - issued(p.id) > 0 then prize = p.id; isJackpot = true end
end
-- 2. weighted by quantity left, 3. fallback
if not prize then
  local total, pool = 0, {}
  for _, p in ipairs(prizes) do
    if not p.j then
      local l = p.q - issued(p.id)
      if l > 0 then table.insert(pool, { p.id, l }); total = total + l end
    end
  end
  if total <= 0 then prize = ARGV[11] else
    local roll = tonumber(ARGV[8]) * total
    for _, e in ipairs(pool) do roll = roll - e[2]; if roll < 0 then prize = e[1]; break end end
    if not prize then prize = pool[#pool][1] end
  end
end
-- bonus: chance = bonusesLeft / guestsStillExpected
local bonus = nil
local btotal, bpool = 0, {}
for _, b in ipairs(bonuses) do
  local l = b.q - issued('b:' .. b.id)
  if l > 0 then table.insert(bpool, { b.id, l }); btotal = btotal + l end
end
if btotal > 0 then
  local still = math.max(1, tonumber(ARGV[7]) - position + 1)
  if tonumber(ARGV[9]) < btotal / still then
    local roll = tonumber(ARGV[10]) * btotal
    for _, e in ipairs(bpool) do roll = roll - e[2]; if roll < 0 then bonus = e[1]; break end end
    if not bonus then bonus = bpool[#bpool][1] end
  end
end

redis.call('HINCRBY', KEYS[3], prize, 1)
if isJackpot then redis.call('HINCRBY', KEYS[3], 'jackpotIssued', 1) end
if bonus then
  redis.call('HINCRBY', KEYS[3], 'b:' .. bonus, 1)
  redis.call('HINCRBY', KEYS[3], 'bonusTotal', 1)
end
local rec = { sessionId = redis.call('HGET', KEYS[1], 'id'), deviceId = dev, prizeId = prize, position = position, createdAt = now }
if bonus then rec.bonusId = bonus end
local enc = cjson.encode(rec)
redis.call('HSET', KEYS[2], dev, enc)
return { 'new', enc }`;

const CLAIM = `
local dev = ARGV[1]
local u = redis.call('HGET', KEYS[2], dev)
if not u then return { 'no_gift' } end
local prior = redis.call('HGET', KEYS[4], dev)
if prior then return { 'prior', prior } end
local unwrap = cjson.decode(u)
local suffixes = cjson.decode(ARGV[6])
local i = 1
local function newCode(brand, prefix)
  while i <= #suffixes do
    local c = brand .. '-' .. prefix .. '-' .. suffixes[i]
    i = i + 1
    if redis.call('SISMEMBER', KEYS[5], c) == 0 then redis.call('SADD', KEYS[5], c); return c end
  end
  error('code_exhausted')
end
local claim = cjson.decode(ARGV[3])
claim.sessionId = unwrap.sessionId
claim.deviceId = dev
claim.prizeId = unwrap.prizeId
claim.createdAt = tonumber(ARGV[2])
claim.code = newCode('MORUS', cjson.decode(ARGV[4])[unwrap.prizeId])
if unwrap.bonusId then
  claim.bonusId = unwrap.bonusId
  claim.bonusCode = newCode(ARGV[7], cjson.decode(ARGV[5])[unwrap.bonusId])
end
local enc = cjson.encode(claim)
redis.call('HSET', KEYS[4], dev, enc)
return { 'new', enc }`;

const prizesArg = (cfg: AllocationConfig) =>
  JSON.stringify(PRIZES.map((p) => ({ id: p.id, q: cfg.prizeQty[p.id] ?? p.quantity, j: p.isJackpot })));
const bonusesArg = (cfg: AllocationConfig) =>
  JSON.stringify(BONUS_GIFTS.map((b) => ({ id: b.id, q: cfg.bonusQty[b.id] ?? b.quantity })));
const PRIZE_PREFIXES = JSON.stringify(Object.fromEntries(PRIZES.map((p) => [p.id, p.codePrefix])));
const BONUS_PREFIXES = JSON.stringify(Object.fromEntries(BONUS_GIFTS.map((b) => [b.id, b.codePrefix])));

const str = (v: unknown) => (v === null || v === undefined || v === false ? "" : String(v));

function toSnapshot(raw: unknown): SessionSnapshot {
  const a = raw as unknown[];
  const startedAt = str(a[1]);
  const endsAt = str(a[2]);
  return {
    session: {
      id: str(a[0]),
      startedAt: startedAt ? new Date(Number(startedAt)) : null,
      endsAt: endsAt ? new Date(Number(endsAt)) : null,
    },
    stats: { unwrapCount: Number(a[3]) || 0, jackpotUnwrapped: Number(a[4]) > 0, bonusCount: Number(a[5]) || 0 },
  };
}

function parseUnwrap(json: string): UnwrapRecord {
  const r = JSON.parse(json);
  return {
    sessionId: r.sessionId,
    deviceId: r.deviceId,
    prizeId: r.prizeId as PrizeId,
    bonusId: (r.bonusId as BonusId) ?? null,
    position: Number(r.position),
    createdAt: new Date(Number(r.createdAt)),
  };
}

function parseClaim(json: string): ClaimRecord {
  const r = JSON.parse(json);
  return {
    ...r,
    bonusId: r.bonusId ?? null,
    bonusCode: r.bonusCode ?? null,
    consent: r.consent === true,
    createdAt: new Date(Number(r.createdAt)),
  };
}

export class RedisGiftStore implements GiftStore {
  readonly kind = "redis" as const;
  private keys: string[];

  constructor(
    private redis: RedisLike,
    private prefix = "giftdrop",
  ) {
    this.keys = ["session", "unwraps", "issued", "claims", "codes"].map((k) => `${prefix}:${k}`);
  }

  private run(script: string, args: (string | number)[]) {
    return this.redis.eval(script, this.keys, args.map(String));
  }

  async snapshot() {
    return toSnapshot(await this.run(STATE, [randomUUID()]));
  }

  async startSession(durationSeconds: number, now: Date, restart: boolean) {
    return toSnapshot(await this.run(START, [randomUUID(), now.getTime(), durationSeconds * 1000, restart ? "1" : "0"]));
  }

  async endSession(now: Date) {
    return toSnapshot(await this.run(ADJUST, [randomUUID(), now.getTime(), "end", 0]));
  }

  async extendSession(now: Date, ms: number) {
    return toSnapshot(await this.run(ADJUST, [randomUUID(), now.getTime(), "extend", Math.round(ms)]));
  }

  async resetSession() {
    // Keep a copy of any leads before wiping (an accidental reset must never lose them).
    const { session } = await this.snapshot();
    const claimsKey = this.keys[3];
    if (await this.redis.exists(claimsKey)) {
      await this.redis.rename(claimsKey, `${this.prefix}:archive:${session.id}:claims`);
    }
    return toSnapshot(await this.run(RESET, [randomUUID()]));
  }

  async unwrap(deviceId: string, now: Date, cfg: AllocationConfig): Promise<UnwrapOutcome> {
    const res = (await this.run(UNWRAP, [
      randomUUID(),
      now.getTime(),
      deviceId,
      cfg.jackpotPosition,
      prizesArg(cfg),
      bonusesArg(cfg),
      cfg.expectedGuests,
      Math.random(),
      Math.random(),
      Math.random(),
      FALLBACK_PRIZE_ID,
    ])) as unknown[];
    const kind = str(res[0]);
    if (kind === "not_started" || kind === "closed") return { ok: false, reason: kind };
    const unwrap = parseUnwrap(str(res[1]));
    const claimJson = str(res[2]);
    return { ok: true, unwrap, existingClaim: claimJson ? parseClaim(claimJson) : undefined };
  }

  async claim(input: ClaimInput, now: Date): Promise<ClaimOutcome> {
    const base = JSON.stringify({
      name: input.name,
      email: input.email,
      company: input.company,
      phone: input.phone,
      consent: input.consent,
      consentText: input.consentText,
    });
    const suffixes = JSON.stringify(Array.from({ length: 12 }, () => randomSuffix()));
    const res = (await this.run(CLAIM, [
      input.deviceId,
      now.getTime(),
      base,
      PRIZE_PREFIXES,
      BONUS_PREFIXES,
      suffixes,
      BONUS_CODE_BRAND,
    ])) as unknown[];
    const kind = str(res[0]);
    if (kind === "no_gift") return { ok: false, reason: "no_gift" };
    return { ok: true, claim: parseClaim(str(res[1])), alreadyClaimed: kind === "prior" };
  }

  async listClaims() {
    return (await this.redis.hvals(this.keys[3])).map((j) => parseClaim(String(j)));
  }

  /** Stored outside the session keys, so Reset never touches it. */
  async getOfferOverrides(): Promise<OfferOverrides> {
    const raw = await this.redis.get(`${this.prefix}:offer-copy`);
    if (!raw) return {};
    try {
      return JSON.parse(String(raw)) as OfferOverrides;
    } catch {
      return {};
    }
  }

  async setOfferOverrides(o: OfferOverrides) {
    await this.redis.set(`${this.prefix}:offer-copy`, JSON.stringify(o));
  }

  private async getJson<T>(name: string): Promise<T | null> {
    const raw = await this.redis.get(`${this.prefix}:${name}`);
    if (!raw) return null;
    try {
      return JSON.parse(String(raw)) as T;
    } catch {
      return null;
    }
  }

  async getSettings(): Promise<SettingsOverrides> {
    return (await this.getJson<SettingsOverrides>("settings")) ?? {};
  }

  async setSettings(o: SettingsOverrides) {
    await this.redis.set(`${this.prefix}:settings`, JSON.stringify(o));
  }

  async getLogo(): Promise<StoredLogo | null> {
    return this.getJson<StoredLogo>("logo");
  }

  async setLogo(logo: StoredLogo | null) {
    if (logo) {
      await this.redis.set(`${this.prefix}:logo`, JSON.stringify(logo));
      await this.redis.set(`${this.prefix}:logo-version`, String(logo.updatedAt));
    } else {
      await this.redis.del(`${this.prefix}:logo`);
      await this.redis.del(`${this.prefix}:logo-version`);
    }
  }

  async getLogoVersion() {
    return Number(await this.redis.get(`${this.prefix}:logo-version`)) || 0;
  }

  async listUnwraps() {
    return (await this.redis.hvals(this.keys[1])).map((j) => parseUnwrap(String(j)));
  }
}

export function createRedisStoreFromEnv(): RedisGiftStore | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  const client = new Redis({ url, token, automaticDeserialization: false });
  const adapter: RedisLike = {
    eval: (script, keys, args) => client.eval(script, keys, args),
    hvals: (key) => client.hvals(key) as Promise<string[]>,
    exists: (key) => client.exists(key),
    rename: (a, b) => client.rename(a, b),
    get: (key) => client.get<string>(key),
    set: (key, value) => client.set(key, value),
    del: (key) => client.del(key),
  };
  return new RedisGiftStore(adapter, process.env.GIFT_DROP_KEY_PREFIX || "giftdrop");
}
