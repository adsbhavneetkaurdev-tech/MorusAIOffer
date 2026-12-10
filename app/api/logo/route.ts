import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * GET /api/logo — the logo every screen shows. Serves the one uploaded in
 * /admin, or redirects to the built-in public/morus-logo.png. Cached for a
 * short time at the edge so 120 phones don't each hit the database.
 */
export async function GET(req: Request) {
  try {
    const logo = await getStore().getLogo();
    const m = logo && /^data:(image\/(?:png|jpeg|webp|svg\+xml));base64,([A-Za-z0-9+/=]+)$/.exec(logo.dataUrl);
    if (m) {
      return new Response(Buffer.from(m[2], "base64"), {
        headers: {
          "Content-Type": m[1],
          "Cache-Control": "public, max-age=30, s-maxage=30, stale-while-revalidate=300",
          "X-Content-Type-Options": "nosniff",
          ...(m[1] === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:" } : {}),
        },
      });
    }
  } catch (err) {
    console.error("[logo] store error", err);
  }
  return new Response(null, {
    status: 307,
    headers: { Location: new URL("/morus-logo.png", req.url).toString(), "Cache-Control": "public, max-age=30, s-maxage=30" },
  });
}
