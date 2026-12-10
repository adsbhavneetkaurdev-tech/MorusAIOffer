import { serverConfig } from "@/lib/config";
import { fail, ok, readJson } from "@/lib/http";
import { getPrize, mergeOffers } from "@/lib/prizes";
import { getStore } from "@/lib/store";
import type { UnwrapResponse } from "@/lib/types";
import { DEVICE_ID_RE } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * POST /api/unwrap  body: { deviceId }
 * Prize (+ optional bonus) assignment happens HERE (server), never in the browser.
 * Same device -> same result, even after the countdown ends.
 */
export async function POST(req: Request) {
  const body = await readJson(req);
  const deviceId = body?.deviceId;
  if (typeof deviceId !== "string" || !DEVICE_ID_RE.test(deviceId)) {
    return fail(400, "invalid_request", "Missing or invalid deviceId.");
  }

  let result;
  try {
    result = await getStore().unwrap(deviceId, new Date(), {
      jackpotPosition: serverConfig.jackpotPosition,
      expectedGuests: serverConfig.expectedGuests,
    });
  } catch (err) {
    console.error("[unwrap] store error", err);
    return fail(503, "server_error", "The gift drop is temporarily unavailable. Please tap again.");
  }
  if (!result.ok) {
    return result.reason === "closed"
      ? fail(410, "closed", "The gifts have all been wrapped up.")
      : fail(409, "not_started", "The gift drop has not started yet.");
  }

  const { unwrap, existingClaim } = result;
  const offers = mergeOffers(await getStore().getOfferOverrides().catch(() => ({})));
  const prize = getPrize(unwrap.prizeId);
  return ok<UnwrapResponse>({
    sessionId: unwrap.sessionId,
    prizeId: prize.id,
    prizeLabel: prize.label,
    isJackpot: prize.isJackpot,
    position: unwrap.position,
    bonusId: unwrap.bonusId,
    bonusLabel: unwrap.bonusId ? (offers.find((o) => o.id === unwrap.bonusId)?.label ?? null) : null,
    ...(existingClaim ? { code: existingClaim.code, bonusCode: existingClaim.bonusCode ?? undefined } : {}),
  });
}
