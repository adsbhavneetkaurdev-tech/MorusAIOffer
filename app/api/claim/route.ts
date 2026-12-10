import { serverConfig } from "@/lib/config";
import { fail, ok, readJson } from "@/lib/http";
import { getStore } from "@/lib/store";
import type { ClaimResponse } from "@/lib/types";
import { CONSENT_TEXT, DEVICE_ID_RE, formatPhone, validateClaim } from "@/lib/validation";

export const dynamic = "force-dynamic";

const str = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * POST /api/claim  body: { deviceId, name, email, company, phone, consent }
 * Validates, generates the gift code(s) and saves the lead (see /admin).
 * Idempotent: the same device always gets the same code back.
 */
export async function POST(req: Request) {
  const body = await readJson(req);
  if (!body) return fail(400, "invalid_request", "Invalid JSON body.");
  const deviceId = str(body.deviceId);
  if (!DEVICE_ID_RE.test(deviceId)) return fail(400, "invalid_request", "Missing or invalid deviceId.");

  const values = {
    name: str(body.name).trim(),
    email: str(body.email).trim().toLowerCase(),
    company: str(body.company).trim(),
    phone: str(body.phone),
    consent: body.consent === true,
  };
  const fields = validateClaim(values);
  if (Object.keys(fields).length) {
    return fail(422, "validation", "Please check the highlighted fields.", { fields });
  }

  const store = getStore();
  const now = new Date();
  let result;
  try {
    const { session } = await store.snapshot();
    if (session.endsAt && now.getTime() > session.endsAt.getTime() + serverConfig.claimGraceMs) {
      return fail(410, "closed", "Claims for tonight's gifts have closed.");
    }
    result = await store.claim({ deviceId, ...values, phone: formatPhone(values.phone), consentText: CONSENT_TEXT }, now);
  } catch (err) {
    console.error("[claim] store error", err);
    return fail(503, "server_error", "We couldn't save your claim just now. Please tap Claim again.");
  }
  if (!result.ok) return fail(404, "no_gift", "We couldn't find a gift for this device. Unwrap one first.");

  const { claim } = result;
  return ok<ClaimResponse>({ code: claim.code, ...(claim.bonusCode ? { bonusCode: claim.bonusCode } : {}) });
}
