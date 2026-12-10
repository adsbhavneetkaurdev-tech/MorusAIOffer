"use client";
import { AnimatePresence, animate, m, useReducedMotion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { PRIZES, TOTAL_BONUSES, defaultOffers, getBonus, type OfferCopy } from "@/lib/prizes";
import type { PrizeInfo } from "@/lib/settings";
import { formatClock } from "@/lib/useSession";
import { GiftBox, LightRays } from "../GiftBox";
import { ClockIcon, SparkleIcon } from "../Icons";
import { LogoLabel, SponsorLogo } from "../Logo";
import { Snow } from "../Snow";

export interface ProjectorViewProps {
  status: "loading" | "waiting" | "live" | "closed";
  remainingMs: number | null;
  count: number;
  qrUrl: string;
  showJackpotBanner?: boolean;
  showClosedOverlay?: boolean;
  /** "Bonus gift unwrapped!" toast */
  showBonusToast?: boolean;
  bonusCount?: number;
  /** Live bonus-offer wording (editable in /admin) */
  offers?: OfferCopy[];
  /** Live Morus AI prize quantities + wording (editable in /admin) */
  prizes?: PrizeInfo[];
  /** Total bonus gifts this round (editable in /admin) */
  bonusTotal?: number;
  /** Preview mode: no snow animation offset issues, no live number tween */
  staticMode?: boolean;
}

function AnimatedCount({ value, instant }: { value: number; instant?: boolean }) {
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (instant || reduce) {
      setShown(value);
      prev.current = value;
      return;
    }
    const controls = animate(prev.current, value, {
      duration: Math.min(1.2, 0.35 + Math.abs(value - prev.current) * 0.05),
      ease: "easeOut",
      onUpdate: (v) => setShown(Math.round(v)),
    });
    prev.current = value;
    return () => controls.stop();
  }, [value, instant, reduce]);
  return <>{shown}</>;
}

export function ProjectorView({ status, remainingMs, count, qrUrl, showJackpotBanner, showClosedOverlay, showBonusToast, bonusCount = 0, offers, prizes, bonusTotal = TOTAL_BONUSES, staticMode }: ProjectorViewProps) {
  const bonusOffers = offers?.length ? offers : defaultOffers();
  const allPrizes: PrizeInfo[] = prizes?.length ? prizes : PRIZES;
  const jackpotPrize = allPrizes.find((p) => p.isJackpot)!;
  const reduce = useReducedMotion();
  const secs = remainingMs === null ? null : Math.ceil(remainingMs / 1000);
  const live = status === "live";
  const lastMinute = live && secs !== null && secs <= 60;
  const finalTen = live && secs !== null && secs <= 10 && secs > 0;
  const closed = status === "closed";
  const ordered = allPrizes.filter((p) => !p.isJackpot && p.quantity > 0);

  return (
    <div className="bg-evergreen-glow relative isolate h-[1080px] w-[1920px] overflow-hidden font-sans text-cream">
      <Snow className="-z-10" maxFlakes={staticMode ? 90 : 160} density={0.00008} />

      {/* ------------------------------- left ------------------------------- */}
      <section className="absolute bottom-[64px] left-[120px] top-[104px] flex w-[1010px] flex-col">
        <p className="eyebrow text-[26px] tracking-[0.3em] text-gold-light">A surprise from Santa&rsquo;s workshop</p>
        <h1 className="mt-4 whitespace-nowrap font-display text-[118px] font-bold leading-[0.98] tracking-[-0.025em]">
          Scan. Unwrap.
          <br />
          <span className="text-gold">Win.</span>
        </h1>
        <p className="mt-6 max-w-[960px] text-[29px] leading-[1.38] text-mist text-pretty">
          Every realtor in this room wins a gift. One lucky person unwraps the jackpot: a full year of a custom AI-ready website plus a Morus AI Agent.
        </p>

        <ul className="mt-7 flex flex-wrap items-center gap-4" aria-label="Prizes">
          {ordered.map((p) => (
            <li key={p.id} className="flex h-[62px] items-center rounded-full border-2 border-evergreen-line bg-evergreen-deep/50 px-8 text-[26px] font-semibold text-cream">
              {p.pill}
            </li>
          ))}
          {jackpotPrize.quantity > 0 && <li className="flex h-[62px] items-center gap-3 rounded-full bg-gold px-8 text-[26px] font-bold text-ink shadow-[0_0_40px_-6px_rgba(212,168,75,0.7)]">
            {jackpotPrize.pill} <span className="text-[18px] tracking-[0.2em]">· JACKPOT</span>
          </li>}
        </ul>
        {bonusTotal > 0 && <div className="mt-7">
          <p className="eyebrow flex items-center gap-2.5 text-[19px] tracking-[0.24em] text-gold-light">
            <SparkleIcon size={22} className="text-gold" /> Plus {bonusTotal} bonus {bonusTotal === 1 ? "gift" : "gifts"}
          </p>
          <ul className="mt-3 grid grid-cols-3 gap-4" aria-label="Bonus gifts">
            {bonusOffers.map((o) => (
              <li
                key={o.id}
                className="flex flex-col items-start rounded-[22px] border-2 border-gold/70 bg-cranberry px-5 py-3.5 shadow-[0_14px_34px_-16px_rgba(0,0,0,0.6)]"
              >
                <SponsorLogo logo={getBonus(o.id).logo} height={getBonus(o.id).logo === "brar" ? 56 : 38} />
                <span className="mt-2.5 font-display text-[26px] font-bold leading-[1.1] text-cream">{o.short}</span>
                <span className="mt-1 text-[17px] font-semibold leading-tight text-gold-pale">{o.sponsor}</span>
              </li>
            ))}
          </ul>
        </div>}

        <div className="relative mt-7 flex items-baseline gap-5" aria-live="polite">
          <m.span
            key={count}
            initial={staticMode || reduce ? false : { scale: 1.18, color: "#F3D58C" }}
            animate={{ scale: 1, color: "#D4A84B" }}
            transition={{ duration: 0.6 }}
            className="font-display text-[88px] font-bold leading-none tabular-nums text-gold"
            style={{ display: "inline-block", transformOrigin: "left bottom" }}
          >
            <AnimatedCount value={count} instant={staticMode} />
          </m.span>
          <span className="text-[32px] font-medium text-mist">{count === 1 ? "gift unwrapped" : "gifts unwrapped"}</span>
          <AnimatePresence>
            {showBonusToast && (
              <m.span
                key="bonus"
                initial={{ opacity: 0, x: -20, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: "spring", stiffness: 260, damping: 18 }}
                className="ml-4 inline-flex h-[64px] items-center gap-3 self-center rounded-full border-2 border-gold bg-cranberry px-7 text-[26px] font-bold text-cream shadow-[0_0_40px_-8px_rgba(212,168,75,0.8)]"
              >
                <SparkleIcon size={26} className="text-gold-pale" /> Bonus gift unwrapped!
                <span className="text-[20px] font-semibold text-gold-pale">
                  {bonusCount} of {bonusTotal}
                </span>
              </m.span>
            )}
          </AnimatePresence>
        </div>

        <footer className="mt-auto flex items-center gap-5 text-[26px] text-mist">
          <span>Courtesy of Brar Mortgages and</span>
          <LogoLabel height={46} />
        </footer>
      </section>

      {/* ------------------------------- right ------------------------------ */}
      <section className="absolute right-[130px] top-[100px] flex w-[620px] flex-col items-center">
        <div className="relative w-[620px] rounded-[36px] border-[10px] border-gold bg-cream p-[44px] text-ink shadow-[0_40px_90px_-30px_rgba(0,0,0,0.65),0_0_80px_-20px_rgba(212,168,75,0.45)]">
          <div className="absolute -top-[86px] left-1/2 -translate-x-1/2">
            <GiftBox size={150} phase={closed ? "lifted" : "idle"} uid="proj" />
          </div>
          <AnimatePresence mode="wait" initial={false}>
            {closed ? (
              <m.div
                key="thanks"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8 }}
                className="flex h-[612px] flex-col items-center justify-center text-center"
              >
                <p className="font-display text-[60px] font-bold leading-[1.05] text-evergreen">Thanks for playing.</p>
                <p className="mt-6 font-display text-[60px] font-bold leading-[1.05] text-cranberry">Merry Christmas!</p>
              </m.div>
            ) : (
              <m.div key="qr" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} className="flex flex-col items-center">
                <div className="rounded-2xl bg-cream">
                  <QRCodeSVG value={qrUrl} size={512} level="M" bgColor="#FBF6EC" fgColor="#1B1A12" marginSize={0} title="QR code to join the gift drop" />
                </div>
                <p className="mt-7 text-[40px] font-semibold text-ink">Point your camera here</p>
              </m.div>
            )}
          </AnimatePresence>
        </div>

        {/* timer pill */}
        <div className="mt-10" role="timer" aria-live="off">
          {status === "waiting" || status === "loading" ? (
            <div className="flex h-[92px] items-center gap-4 rounded-full bg-cranberry px-12 text-[42px] font-semibold text-cream shadow-[0_18px_40px_-16px_rgba(179,32,46,0.9)]">
              <ClockIcon size={42} strokeWidth={2.2} /> Get ready…
            </div>
          ) : closed ? (
            <div className="flex h-[92px] items-center gap-4 rounded-full border-[3px] border-gold/70 px-12 text-[42px] font-semibold text-gold-pale">
              <ClockIcon size={42} strokeWidth={2.2} /> Gifts are closed
            </div>
          ) : (
            <div
              className={`flex h-[92px] items-center gap-4 rounded-full bg-cranberry px-12 text-[42px] font-semibold text-cream shadow-[0_18px_40px_-16px_rgba(179,32,46,0.9)] ${lastMinute && !staticMode ? "pulse-pill" : ""}`}
            >
              <ClockIcon size={42} strokeWidth={2.2} />
              <span>
                Gifts close in <span className="tabular-nums">{formatClock(remainingMs)}</span>
              </span>
            </div>
          )}
        </div>
      </section>

      {/* --------------------------- final 10 seconds ------------------------ */}
      <AnimatePresence>
        {finalTen && (
          <m.div
            key="final"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-20 flex items-center justify-center bg-evergreen-deep/[0.82]"
          >
            <m.span
              key={secs}
              initial={reduce ? false : { scale: 1.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
              className="font-display text-[560px] font-bold leading-none tabular-nums text-gold drop-shadow-[0_0_80px_rgba(212,168,75,0.55)]"
            >
              {secs}
            </m.span>
            <p className="absolute bottom-[110px] text-[44px] font-semibold text-cream">Last chance: scan and unwrap now!</p>
          </m.div>
        )}
      </AnimatePresence>

      {/* ------------------------------ closed overlay ----------------------- */}
      <AnimatePresence>
        {showClosedOverlay && (
          <m.div
            key="closed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 1.2 } }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-evergreen-deep/[0.93] text-center"
          >
            <m.div className="relative" initial={reduce ? false : { scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 180, damping: 16 }}>
              <LightRays show size={620} />
              <div className="relative">
                <GiftBox size={240} phase="lifted" uid="closedov" />
              </div>
            </m.div>
            <m.h2
              initial={reduce ? false : { y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.6 }}
              className="mt-6 font-display text-[150px] font-bold leading-none tracking-[-0.02em]"
            >
              Gifts are <span className="text-gold">wrapped up!</span>
            </m.h2>
            <m.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-10 text-[40px] text-mist">
              {count > 0 ? `${count} ${count === 1 ? "gift" : "gifts"} unwrapped tonight. Thank you, and Merry Christmas!` : "Thank you, and Merry Christmas!"}
            </m.p>
          </m.div>
        )}
      </AnimatePresence>

      {/* ------------------------------ jackpot banner ----------------------- */}
      <AnimatePresence>
        {showJackpotBanner && (
          <m.div
            key="jackpot"
            initial={{ y: -260, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -260, opacity: 0 }}
            transition={{ type: "spring", stiffness: 160, damping: 18 }}
            className="absolute inset-x-0 top-[40px] z-40 flex justify-center"
          >
            <div className="flex items-center gap-8 rounded-[32px] border-[6px] border-gold bg-cranberry px-14 py-8 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7),0_0_80px_rgba(212,168,75,0.5)]">
              <GiftBox size={120} phase="lifted" uid="jpb" />
              <div>
                <p className="font-display text-[96px] font-bold leading-none tracking-[0.02em]">
                  <span className={staticMode ? "text-gold-pale" : "gold-shimmer"}>JACKPOT CLAIMED!</span>
                </p>
                <p className="mt-3 text-[34px] font-medium text-cream">Someone just unwrapped {jackpotPrize.label.replace(":", " ·")}</p>
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
