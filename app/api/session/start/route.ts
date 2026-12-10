import { isValidHostKey, serverConfig } from "@/lib/config";
import { fail, ok, readJson } from "@/lib/http";
import { loadSettings, sessionPayload } from "@/lib/sessionResponse";
import { getStore } from "@/lib/store";
import type { SessionResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * POST /api/session/start  body: { durationSeconds?: number, hostKey: string, restart?: boolean }
 * Starts the countdown. A running countdown is left alone unless `restart: true`.
 */
export async function POST(req: Request) {
  if (!serverConfig.hostKey) return fail(500, "not_configured", "HOST_KEY is not set on the server.");
  const body = await readJson(req);
  if (!body || !isValidHostKey(body.hostKey)) return fail(401, "unauthorized", "Wrong host key: check the ?host= part of the projector address.");

  try {
    const store = getStore();
    const requested = Number(body.durationSeconds);
    const duration = Number.isFinite(requested) && requested > 0
      ? Math.min(7200, Math.max(10, Math.round(requested)))
      : (await loadSettings(store)).countdownMinutes * 60;
    const now = new Date();
    const snap = await store.startSession(duration, now, body.restart === true);
    return ok<SessionResponse>(await sessionPayload(store, snap, now));
  } catch (err) {
    console.error("[start] store error", err);
    return fail(503, "server_error", "Could not start: the database did not respond. Try again.");
  }
}
