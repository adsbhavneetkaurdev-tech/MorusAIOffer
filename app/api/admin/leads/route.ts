import { buildSummary, leadsToCsv, requireHost } from "@/lib/admin";
import { fail } from "@/lib/http";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** GET /api/admin/leads  (header x-host-key, or ?hostKey=) -> CSV of every claim this round */
export async function GET(req: Request) {
  if (!requireHost(req)) return fail(401, "unauthorized", "Wrong host key.");
  try {
    const { leads } = await buildSummary(getStore());
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    return new Response(leadsToCsv(leads), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="gift-drop-leads-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[admin] store error", err);
    return fail(503, "server_error", "The database did not respond. Try again.");
  }
}
