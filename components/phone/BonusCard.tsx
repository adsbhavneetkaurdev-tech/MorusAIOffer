"use client";
import { m, useReducedMotion } from "framer-motion";
import type { BonusGift } from "@/lib/prizes";
import { SparkleIcon } from "../Icons";
import { SponsorLogo } from "../Logo";

/** "Plus a bonus gift" card on the reveal screen. */
export function BonusCard({ bonus, delay = 0.9 }: { bonus: BonusGift; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <m.div
      initial={{ opacity: 0, scale: reduce ? 1 : 0.85, y: reduce ? 0 : 14 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ delay, type: "spring", stiffness: 220, damping: 17 }}
      className="relative mt-3 w-full overflow-hidden rounded-2xl border-2 border-gold/80 bg-cranberry px-4 py-3 text-left shadow-[0_14px_34px_-14px_rgba(179,32,46,0.9)]"
    >
      <div aria-hidden="true" className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-gold/25 blur-xl" />
      <div className="relative flex items-start justify-between gap-3">
        <p className="eyebrow flex items-center gap-1.5 pt-1 text-[11px] text-gold-pale">
          <SparkleIcon size={14} /> Plus a bonus gift
        </p>
        <SponsorLogo logo={bonus.logo} height={bonus.logo === "brar" ? 34 : 26} />
      </div>
      <p className="mt-1 font-display text-[21px] font-bold leading-tight text-cream">{bonus.title}</p>
      <p className="mt-1 text-[14px] leading-snug text-cream/90">{bonus.detail}</p>
      <p className="mt-1.5 text-[12px] font-semibold text-gold-pale">{bonus.sponsor}</p>
    </m.div>
  );
}
