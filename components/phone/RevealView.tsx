"use client";
import { m, useReducedMotion } from "framer-motion";
import type { BonusGift, Prize } from "@/lib/prizes";
import { BonusCard } from "./BonusCard";
import { GiftBox, LightRays } from "../GiftBox";
import { ArrowIcon, ClockIcon } from "../Icons";
import { Button } from "../ui";
import { formatClock } from "@/lib/useSession";
import { PhoneShell } from "./PhoneShell";

export function RevealView({
  prize,
  bonus = null,
  remainingMs,
  onClaim,
  corner,
}: {
  prize: Prize;
  bonus?: BonusGift | null;
  remainingMs: number | null;
  onClaim: () => void;
  corner?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const jackpot = prize.isJackpot;
  const item = (i: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 16, scale: reduce ? 1 : 0.96 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { delay: 0.08 + i * 0.12, duration: 0.5, ease: [0.2, 0.8, 0.2, 1] as const },
  });
  const open = remainingMs !== null && remainingMs > 0;

  return (
    <PhoneShell corner={corner}>
      <div className={`relative mx-auto mt-2 flex w-full items-center justify-center ${bonus ? "h-[112px]" : "h-[150px]"}`}>
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: "radial-gradient(closest-side, rgba(243,213,140,0.45), rgba(212,168,75,0.1) 60%, rgba(212,168,75,0) 78%)" }}
        />
        <LightRays show size={360} />
        <m.div {...item(0)} className="relative translate-y-6">
          <GiftBox phase="lifted" size={bonus ? 100 : 130} uid="reveal" />
        </m.div>
      </div>

      <div className="flex flex-1 flex-col items-center text-center">
        {jackpot && (
          <m.span
            {...item(0)}
            className="eyebrow mt-3 inline-flex h-8 items-center rounded-full bg-cranberry px-4 text-[12px] text-cream shadow-[0_6px_20px_-6px_rgba(179,32,46,0.9)]"
          >
            Jackpot winner
          </m.span>
        )}
        <m.p {...item(1)} className={`eyebrow text-[12px] text-gold-light ${bonus ? "mt-2" : "mt-4"}`}>
          You unwrapped
        </m.p>
        <m.h1
          {...item(2)}
          className={`font-display font-bold tracking-[-0.02em] ${bonus ? "mt-1" : "mt-2"} ${jackpot ? "prize-jackpot gold-shimmer" : "prize-xl text-gold"}`}
          style={bonus && !jackpot ? { fontSize: "min(15cqw, 58px)" } : undefined}
        >
          {prize.headline}
        </m.h1>
        <m.p {...item(3)} className={`font-display font-bold tracking-[0.18em] ${bonus ? "text-[24px]" : "mt-1 text-[30px]"} ${jackpot ? "gold-shimmer" : "text-gold-pale"}`}>
          FREE
        </m.p>
        <m.p {...item(4)} className={`max-w-[320px] text-mist ${bonus ? "mt-2 text-[15px] leading-snug" : "mt-3 text-[17px] leading-relaxed"}`}>
          of a custom AI-ready website plus your own Morus AI Agent, working your leads 24/7.
        </m.p>
        {bonus && <BonusCard bonus={bonus} />}

        <div className={`mt-auto w-full ${bonus ? "pt-4" : "pt-6"}`}>
          <m.p {...item(5)} className="mb-3 flex items-center justify-center gap-1.5 text-[14px] font-medium text-gold-pale" role="timer">
            <ClockIcon size={16} />
            {open ? (
              <span>
                Gifts close in <span className="tabular-nums font-semibold text-cream">{formatClock(remainingMs)}</span>. Claim yours now
              </span>
            ) : (
              <span>Claim yours now, before the night is over</span>
            )}
          </m.p>
          <m.div {...item(6)}>
            <Button onClick={onClaim}>
              Claim my gift <ArrowIcon size={18} />
            </Button>
          </m.div>
        </div>
      </div>
    </PhoneShell>
  );
}
