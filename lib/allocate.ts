import { BONUS_GIFTS, FALLBACK_PRIZE_ID, PRIZES, type BonusId, type PrizeId } from "./prizes";

/** How many of each prize have already been handed out. */
export type IssuedCounts = Partial<Record<PrizeId, number>>;

/**
 * Pure prize-allocation rule. (lib/store-redis.ts mirrors this in Lua: keep them in sync.) Runs ONLY on the server, inside the store's
 * atomic section (transaction / lock), so two phones can never both win the
 * jackpot or overdraw a prize.
 *
 * 1. Position === jackpotPosition and the jackpot is still available -> jackpot.
 * 2. Otherwise: random non-jackpot prize, weighted by quantity LEFT.
 * 3. Nothing left -> fallback prize (default "1 Month FREE").
 */
export function pickPrize(
  position: number,
  issued: IssuedCounts,
  jackpotPosition: number,
  rng: () => number = Math.random,
  quantities?: Partial<Record<PrizeId, number>>,
): PrizeId {
  const left = (id: PrizeId) => {
    const p = PRIZES.find((x) => x.id === id)!;
    return Math.max(0, (quantities?.[id] ?? p.quantity) - (issued[id] ?? 0));
  };

  const jackpot = PRIZES.find((p) => p.isJackpot);
  if (jackpot && position === jackpotPosition && left(jackpot.id) > 0) {
    return jackpot.id;
  }

  const pool = PRIZES.filter((p) => !p.isJackpot)
    .map((p) => ({ id: p.id, weight: left(p.id) }))
    .filter((p) => p.weight > 0);

  const total = pool.reduce((s, p) => s + p.weight, 0);
  if (total <= 0) return FALLBACK_PRIZE_ID;

  let roll = rng() * total;
  for (const p of pool) {
    roll -= p.weight;
    if (roll < 0) return p.id;
  }
  return pool[pool.length - 1].id;
}

export type BonusIssued = Partial<Record<BonusId, number>>;

/**
 * Bonus rule (on top of the Morus AI prize). Chance per unwrap =
 * bonusesLeft / guestsStillExpected, so the 9 bonuses spread over the night.
 * Returns null for "no bonus this time".
 */
export function pickBonus(
  position: number,
  issued: BonusIssued,
  expectedGuests: number,
  rng: () => number = Math.random,
  quantities?: Partial<Record<BonusId, number>>,
): BonusId | null {
  const pool = BONUS_GIFTS.map((b) => ({ id: b.id, left: Math.max(0, (quantities?.[b.id] ?? b.quantity) - (issued[b.id] ?? 0)) })).filter(
    (b) => b.left > 0,
  );
  const left = pool.reduce((s, b) => s + b.left, 0);
  if (left === 0) return null;
  const stillExpected = Math.max(1, expectedGuests - position + 1);
  if (rng() >= left / stillExpected) return null;
  let roll = rng() * left;
  for (const b of pool) {
    roll -= b.left;
    if (roll < 0) return b.id;
  }
  return pool[pool.length - 1].id;
}
