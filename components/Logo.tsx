"use client";

import { LOGO_HEIGHT, LOGO_SRC, LOGO_WIDTH, SPONSOR_LOGOS, type SponsorLogoId } from "@/lib/brand";

/** Served by app/api/logo: the logo uploaded in /admin, else public/morus-logo.png. */
const LIVE_LOGO_SRC = "/api/logo";

/**
 * The Morus AI logo always sits on a small cream label: its "by Le Techie"
 * part is navy and must never touch the green background directly.
 */
export function LogoLabel({ height = 28, className = "", bare = false }: { height?: number; className?: string; bare?: boolean }) {
  // Width follows the image's own proportions (an uploaded logo can be any shape);
  // capped so a very wide logo can't push the layout around.
  const maxWidth = Math.round(height * Math.max(4, LOGO_WIDTH / LOGO_HEIGHT));
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={LIVE_LOGO_SRC}
      height={height}
      alt="Morus AI"
      decoding="async"
      style={{ height, width: "auto", maxWidth, objectFit: "contain" }}
      className="block"
      onError={(e) => {
        const el = e.currentTarget;
        if (!el.src.endsWith(LOGO_SRC)) el.src = LOGO_SRC;
      }}
    />
  );
  if (bare) return img;
  const padY = Math.max(6, Math.min(12, Math.round(height * 0.26)));
  const padX = Math.max(8, Math.min(16, Math.round(height * 0.4)));
  return (
    <span
      className={`inline-flex items-center rounded-[10px] bg-cream shadow-[0_1px_0_rgba(0,0,0,0.15)] ${className}`}
      style={{ padding: `${padY}px ${padX}px`, borderRadius: height > 40 ? 10 : 8 }}
    >
      {img}
    </span>
  );
}

/** Brar Mortgages / Goodwill Inspections logo on a small cream label (bonus offers). */
export function SponsorLogo({ logo, height = 28, className = "" }: { logo: SponsorLogoId; height?: number; className?: string }) {
  const l = SPONSOR_LOGOS[logo];
  const width = Math.round((height * l.width) / l.height);
  const pad = Math.max(3, Math.round(height * 0.14));
  return (
    <span
      className={`inline-flex shrink-0 items-center bg-cream shadow-[0_1px_0_rgba(0,0,0,0.15)] ${className}`}
      style={{ padding: `${pad}px ${pad + 2}px`, borderRadius: height > 40 ? 10 : 7 }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={l.src} width={width} height={height} alt={l.alt} decoding="async" style={{ width, height }} className="block" />
    </span>
  );
}
