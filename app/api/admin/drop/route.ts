import { requireHost } from "@/lib/admin";
import { fail, ok, readJson } from "@/lib/http";
import { loadSettings, sessionPayload } from "@/lib/sessionResponse";
import { getStore } from "@/lib/store";
import type { SessionResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const ACTIONS = ["start", "restart", "end", "extend", "reset"] as const;
type Action = (typeof ACTIONS)[number];

/**
 * POST /api/admin/drop  header: x-host-key
 * body: { action: "start" | "restart" | "end" | "extend" | "reset", minutes?: number }
 *   start    start the countdown (minutes, or the saved countdown length). A running one is left alone.
 *   restart  start the countdown again from the full length (keeps gifts already given)
 *   end      close the drop right now
 *   extend   add `minutes` (default 1) to a running countdown; negative shortens it
 *   reset    new round: empty counters and full inventory (leads are archived, not deleted)
 */
export async function POST(req: Request) {
  if (!requireHost(req)) return fail(401, "unauthorized", "Wrong host key.");
  const body = await readJson(req);
  const action = body?.action as Action;
  if (!ACTIONS.includes(action)) return fail(400, "invalid_request", "Unknown action.");

  const store = getStore();
  const now = new Date();
  try {
    const rawMinutes = Number(body?.minutes);
    let snap;
    if (action === "start" || action === "restart") {
      const minutes = Number.isFinite(rawMinutes) && rawMinutes > 0 ? rawMinutes : (await loadSettings(store)).countdownMinutes;
      const seconds = Math.min(7200, Math.max(10, Math.round(minutes * 60)));
      snap = await store.startSession(seconds, now, action === "restart");
    } else if (action === "end") {
      snap = await store.endSession(now);
    } else if (action === "extend") {
      const minutes = Number.isFinite(rawMinutes) && rawMinutes !== 0 ? Math.max(-60, Math.min(60, rawMinutes)) : 1;
      snap = await store.extendSession(now, minutes * 60_000);
    } else {
      snap = await store.resetSession();
    }
    return ok<SessionResponse>(await sessionPayload(store, snap, now));
  } catch (err) {
    console.error("[admin/drop] store error", err);
    return fail(503, "server_error", "The database did not respond. Try again.");
  }
}
