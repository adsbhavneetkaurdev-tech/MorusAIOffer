import { fail, ok } from "@/lib/http";
import { sessionPayload } from "@/lib/sessionResponse";
import { getStore } from "@/lib/store";
import type { SessionResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

/** GET /api/session */
export async function GET() {
  try {
    const store = getStore();
    const snap = await store.snapshot();
    return ok<SessionResponse>(await sessionPayload(store, snap));
  } catch (err) {
    console.error("[session] store error", err);
    return fail(503, "server_error", "The gift drop is temporarily unavailable.");
  }
}
