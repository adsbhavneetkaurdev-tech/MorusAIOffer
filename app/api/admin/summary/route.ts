import { buildSummary, requireHost } from "@/lib/admin";
import { fail, ok } from "@/lib/http";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** GET /api/admin/summary  header: x-host-key -> everything the /admin dashboard shows */
export async function GET(req: Request) {
  if (!requireHost(req)) return fail(401, "unauthorized", "Wrong host key.");
  try {
    return ok(await buildSummary(getStore()));
  } catch (err) {
    console.error("[admin] store error", err);
    return fail(503, "server_error", "The database did not respond. Try again.");
  }
}
