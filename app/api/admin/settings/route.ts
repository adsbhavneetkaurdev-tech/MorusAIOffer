import { requireHost } from "@/lib/admin";
import { envDefaults } from "@/lib/config";
import { fail, ok, readJson } from "@/lib/http";
import { BONUS_GIFTS } from "@/lib/prizes";
import { loadSettings } from "@/lib/sessionResponse";
import {
  LIMITS,
  PRIZE_COPY_FIELDS,
  PRIZE_FIELD_LIMITS,
  defaultSettings,
  diffSettings,
  type DropSettings,
} from "@/lib/settings";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

const PRIZE_NAMES: Record<string, string> = { jackpot: "the jackpot", "6m": "6 months", "3m": "3 months", "1m": "1 month" };

/**
 * PUT /api/admin/settings  header: x-host-key
 * body: { settings: DropSettings }  or  { restoreDefault: true }
 * Countdown length, jackpot position, expected guests, prize quantities and
 * Morus AI prize wording. Kept across Resets. Quantities can't go below what
 * has already been given out this round.
 */
export async function PUT(req: Request) {
  if (!requireHost(req)) return fail(401, "unauthorized", "Wrong host key.");
  const body = await readJson(req);
  if (!body) return fail(400, "invalid_request", "Missing settings.");
  const store = getStore();
  const env = envDefaults();

  try {
    if (body.restoreDefault === true) {
      await store.setSettings({});
      return ok({ settings: defaultSettings(env) });
    }

    const input = body.settings as Partial<DropSettings> | undefined;
    const current = await loadSettings(store);
    if (!input) return fail(400, "invalid_request", "Missing settings.");

    const int = (v: unknown, [min, max]: readonly [number, number], what: string) => {
      const n = Number(v);
      if (!Number.isInteger(n) || n < min || n > max) throw new RangeError(`${what} must be a whole number from ${min} to ${max}.`);
      return n;
    };

    const unwraps = await store.listUnwraps();
    const given: Record<string, number> = {};
    for (const u of unwraps) {
      given[u.prizeId] = (given[u.prizeId] ?? 0) + 1;
      if (u.bonusId) given[`b:${u.bonusId}`] = (given[`b:${u.bonusId}`] ?? 0) + 1;
    }

    const next: DropSettings = {
      countdownMinutes: int(input.countdownMinutes ?? current.countdownMinutes, LIMITS.countdownMinutes, "Countdown minutes"),
      jackpotPosition: int(input.jackpotPosition ?? current.jackpotPosition, LIMITS.jackpotPosition, "Jackpot position"),
      expectedGuests: int(input.expectedGuests ?? current.expectedGuests, LIMITS.expectedGuests, "Expected guests"),
      prizes: current.prizes.map((p) => {
        const e = input.prizes?.find((x) => x.id === p.id);
        if (!e) return p;
        const out = { ...p, quantity: int(e.quantity ?? p.quantity, LIMITS.quantity, `Quantity for ${PRIZE_NAMES[p.id]}`) };
        const min = p.id === "1m" ? 0 : (given[p.id] ?? 0); // 1 month is the uncapped fallback
        if (out.quantity < min) throw new RangeError(`${PRIZE_NAMES[p.id]}: ${min} already given this round, so the quantity can't be lower than ${min}.`);
        for (const f of PRIZE_COPY_FIELDS) {
          const v = e[f];
          if (typeof v !== "string") continue;
          const t = v.replace(/\s+/g, " ").trim();
          if (!t) throw new RangeError("Every prize text needs some words (use Restore defaults to go back).");
          if (t.length > PRIZE_FIELD_LIMITS[f]) throw new RangeError(`That prize text is too long (max ${PRIZE_FIELD_LIMITS[f]} characters).`);
          out[f] = t;
        }
        return out;
      }),
      bonusQty: Object.fromEntries(
        BONUS_GIFTS.map((b) => {
          const q = int(input.bonusQty?.[b.id] ?? current.bonusQty[b.id], LIMITS.quantity, `Quantity for ${b.short}`);
          const min = given[`b:${b.id}`] ?? 0;
          if (q < min) throw new RangeError(`${b.short}: ${min} already given this round, so the quantity can't be lower than ${min}.`);
          return [b.id, q];
        }),
      ) as DropSettings["bonusQty"],
    };

    await store.setSettings(diffSettings(env, next));
    return ok({ settings: next });
  } catch (err) {
    if (err instanceof RangeError) return fail(422, "validation", err.message);
    console.error("[admin/settings] store error", err);
    return fail(503, "server_error", "Could not save: the database did not respond. Try again.");
  }
}
