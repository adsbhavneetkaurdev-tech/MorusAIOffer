import { isValidHostKey, serverConfig } from "@/lib/config";
import { fail, ok, readJson } from "@/lib/http";
import { sessionPayload } from "@/lib/sessionResponse";
import { getStore } from "@/lib/store";
import type { SessionResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

/** POST /api/session/reset  body: { hostKey } -> fresh "waiting" session, full inventory. */
export async function POST(req: Request) {
  if (!serverConfig.hostKey) return fail(500, "not_configured", "HOST_KEY is not set on the server.");
  const body = await readJson(req);
  if (!body || !isValidHostKey(body.hostKey)) return fail(401, "unauthorized", "Wrong host key: check the ?host= part of the projector address.");
  try {
    const store = getStore();
    const snap = await store.resetSession();
    return ok<SessionResponse>(await sessionPayload(store, snap));
  } catch (err) {
    console.error("[reset] store error", err);
    return fail(503, "server_error", "Could not reset: the database did not respond. Try again.");
  }
}
