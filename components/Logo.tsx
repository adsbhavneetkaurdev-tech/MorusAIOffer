import { LOGO_HEIGHT, LOGO_SRC, LOGO_WIDTH } from "@/lib/brand";

/**
 * The Morus AI logo always sits on a small cream label: its "by Le Techie"
 * part is navy and must never touch the green background directly.
 */
export function LogoLabel({ height = 28, className = "", bare = false }: { height?: number; className?: string; bare?: boolean }) {
  const width = Math.round((height * LOGO_WIDTH) / LOGO_HEIGHT);
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={LOGO_SRC}
      width={width}
      height={height}
      alt="Morus AI by Le Techie"
      decoding="async"
      style={{ width, height }}
      className="block"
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
