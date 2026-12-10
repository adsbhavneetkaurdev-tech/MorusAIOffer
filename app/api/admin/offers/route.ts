import { requireHost } from "@/lib/admin";
import { fail, ok, readJson } from "@/lib/http";
import {
  BONUS_GIFTS,
  EDITABLE_OFFER_FIELDS,
  OFFER_FIELD_LIMITS,
  defaultOffers,
  mergeOffers,
  type OfferOverrides,
} from "@/lib/prizes";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * PUT /api/admin/offers  header: x-host-key
 * body: { id: "appraisal" | "lawyer" | "inspection", copy: { short?, title?, detail?, sponsor?, label? } }
 *   or  { id, restoreDefault: true }
 * Saves the wording of ONE bonus offer. Phones and the projector pick it up on their next poll.
 */
export async function PUT(req: Request) {
  if (!requireHost(req)) return fail(401, "unauthorized", "Wrong host key.");
  const body = await readJson(req);
  const id = body?.id;
  const bonus = BONUS_GIFTS.find((b) => b.id === id);
  if (!body || !bonus) return fail(400, "invalid_request", "Unknown offer.");

  const store = getStore();
  try {
    const current = await store.getOfferOverrides();
    const next: OfferOverrides = { ...current };

    if (body.restoreDefault === true) {
      delete next[bonus.id];
    } else {
      const copy = (body.copy ?? {}) as Record<string, unknown>;
      const defaults = defaultOffers().find((o) => o.id === bonus.id)!;
      const entry: Partial<Record<(typeof EDITABLE_OFFER_FIELDS)[number], string>> = {};
      for (const f of EDITABLE_OFFER_FIELDS) {
        const v = copy[f];
        if (typeof v !== "string") continue;
        const t = v.replace(/\s+/g, " ").trim();
        if (!t) return fail(422, "validation", "Every field needs some text (use Restore default to go back).");
        if (t.length > OFFER_FIELD_LIMITS[f]) {
          return fail(422, "validation", `That text is too long (max ${OFFER_FIELD_LIMITS[f]} characters).`);
        }
        if (t !== defaults[f]) entry[f] = t; // only store what differs from the default
      }
      if (Object.keys(entry).length) next[bonus.id] = entry;
      else delete next[bonus.id];
    }

    await store.setOfferOverrides(next);
    return ok({ offers: mergeOffers(next) });
  } catch (err) {
    console.error("[offers] store error", err);
    return fail(503, "server_error", "Could not save: the database did not respond. Try again.");
  }
}
