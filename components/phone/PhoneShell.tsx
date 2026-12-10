"use client";
import { LogoLabel } from "../Logo";
import { Snow } from "../Snow";

/**
 * Dark evergreen phone screen with snow, logo label and eyebrow at top.
 * `corner` renders in the top-right (the sound toggle).
 */
export function PhoneShell({
  children,
  corner,
  eyebrow = "With Brar Mortgages",
  snow = true,
  fill = true,
}: {
  children: React.ReactNode;
  corner?: React.ReactNode;
  eyebrow?: string | null;
  snow?: boolean;
  fill?: boolean;
}) {
  return (
    <div className={`bg-evergreen-glow relative isolate flex flex-col overflow-hidden text-cream ${fill ? "flex-1" : ""}`}>
      {snow && <Snow className="-z-10" />}
      <header className="relative flex flex-col items-center px-5 pt-[max(20px,env(safe-area-inset-top))]">
        <LogoLabel height={26} />
        {eyebrow && <p className="eyebrow mt-3 text-[11px] text-gold-light">{eyebrow}</p>}
        {corner && <div className="absolute right-3 top-[max(12px,env(safe-area-inset-top))]">{corner}</div>}
      </header>
      <main className="relative flex flex-1 flex-col px-6 [container-type:inline-size] pb-[max(24px,env(safe-area-inset-bottom))]">{children}</main>
    </div>
  );
}
