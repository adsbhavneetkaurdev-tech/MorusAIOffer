import { requireHost } from "@/lib/admin";
import { fail, ok, readJson } from "@/lib/http";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** ~700 KB of base64 (about 500 KB of image). The dashboard shrinks bigger files before upload. */
const MAX_DATA_URL = 700_000;

/**
 * PUT /api/admin/logo     header: x-host-key   body: { dataUrl: "data:image/png;base64,..." }
 * DELETE /api/admin/logo  header: x-host-key   -> back to the built-in logo
 * Kept across Resets. Screens pick it up within about a minute.
 */
export async function PUT(req: Request) {
  if (!requireHost(req)) return fail(401, "unauthorized", "Wrong host key.");
  const body = await readJson(req);
  const dataUrl = body?.dataUrl;
  if (typeof dataUrl !== "string" || !/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
    return fail(422, "validation", "Please choose a PNG, JPG, WebP or SVG image.");
  }
  if (dataUrl.length > MAX_DATA_URL) return fail(422, "validation", "That image is too large. Please use one under 500 KB.");
  try {
    const updatedAt = Date.now();
    await getStore().setLogo({ dataUrl, updatedAt });
    return ok({ logoVersion: updatedAt });
  } catch (err) {
    console.error("[admin/logo] store error", err);
    return fail(503, "server_error", "Could not save: the database did not respond. Try again.");
  }
}

export async function DELETE(req: Request) {
  if (!requireHost(req)) return fail(401, "unauthorized", "Wrong host key.");
  try {
    await getStore().setLogo(null);
    return ok({ logoVersion: 0 });
  } catch (err) {
    console.error("[admin/logo] store error", err);
    return fail(503, "server_error", "Could not save: the database did not respond. Try again.");
  }
}
