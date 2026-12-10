"use client";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { revealBurst } from "@/lib/confetti";
import { GiftBox, LightRays, type BoxPhase } from "../GiftBox";
import { Button, CloseIn } from "../ui";
import { PhoneShell } from "./PhoneShell";

function Hero() {
  return (
    <div className="mt-5 text-center">
      <h1 className="font-display text-[clamp(28px,4.4svh,34px)] font-bold leading-[1.08] tracking-[-0.01em] text-cream text-balance">
        <span className="block">Merry Christmas!</span> <span className="text-gold-light">A gift has your name on it.</span>
      </h1>
      <p className="mx-auto mt-2.5 max-w-[320px] text-[16px] leading-snug text-mist">
        Every gift is a winner. One lucky realtor tonight unwraps the jackpot.
      </p>
    </div>
  );
}

function BoxStage({ phase, onTap, disabled, boxRef }: { phase: BoxPhase; onTap?: () => void; disabled?: boolean; boxRef?: React.Ref<HTMLDivElement> }) {
  return (
    <div className="relative flex flex-1 items-center justify-center py-2" style={{ minHeight: 200 }}>
      {/* soft gold radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: "radial-gradient(closest-side, rgba(243,213,140,0.38), rgba(212,168,75,0.12) 55%, rgba(212,168,75,0) 75%)" }}
      />
      <LightRays show={phase === "open"} />
      <div ref={boxRef} className="relative [&_svg]:h-auto [&_svg]:w-[min(230px,30svh)]">
        {onTap ? (
          <button
            type="button"
            onClick={onTap}
            disabled={disabled}
            aria-label="Tap the gift to unwrap it"
            className="block rounded-3xl disabled:cursor-default"
          >
            <GiftBox phase={phase} uid="hero" />
          </button>
        ) : (
          <GiftBox phase={phase} uid="hero" />
        )}
      </div>
    </div>
  );
}

export interface UnwrapViewProps {
  remainingMs: number | null;
  /** true once the guest tapped (the request to /api/unwrap is in flight) */
  opening: boolean;
  /** set once the server answered; the lid only pops after this */
  result: { isJackpot: boolean } | null;
  onTap: () => void;
  onPhase?: (p: BoxPhase) => void;
  onOpened: () => void;
  error?: string | null;
  corner?: React.ReactNode;
}

export function UnwrapView({ remainingMs, opening, result, onTap, onPhase, onOpened, error, corner }: UnwrapViewProps) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<BoxPhase>("idle");
  const [minShakeDone, setMinShakeDone] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const cb = useRef({ onPhase, onOpened });
  cb.current = { onPhase, onOpened };

  // idle -> shake when the guest taps
  useEffect(() => {
    if (!opening) {
      setPhase("idle");
      setMinShakeDone(false);
      return;
    }
    setPhase("shake");
    cb.current.onPhase?.("shake");
    const t = setTimeout(() => setMinShakeDone(true), reduce ? 300 : 800);
    return () => clearTimeout(t);
  }, [opening, reduce]);

  // shake -> pop -> open, once the server result is in.
  // Timers live in a ref: changing `phase` must not cancel the sequence.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (phase !== "shake" || !minShakeDone || !result) return;
    setPhase("pop");
    cb.current.onPhase?.("pop");
    const jackpot = result.isJackpot;
    timers.current.push(
      setTimeout(() => {
        setPhase("open");
        cb.current.onPhase?.("open");
        const r = boxRef.current?.getBoundingClientRect();
        const origin = r
          ? { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height * 0.35) / window.innerHeight }
          : undefined;
        revealBurst(jackpot, origin);
      }, 170),
      setTimeout(() => cb.current.onOpened(), reduce ? 700 : 1050),
    );
  }, [phase, minShakeDone, result, reduce]);

  const busy = phase !== "idle";

  return (
    <PhoneShell corner={corner}>
      <m.div animate={{ opacity: busy ? 0.25 : 1 }} transition={{ duration: 0.3 }}>
        <Hero />
      </m.div>
      <BoxStage phase={phase} onTap={busy ? undefined : onTap} boxRef={boxRef} />
      <m.div className="pb-2" animate={{ opacity: busy ? 0 : 1, y: busy ? 12 : 0 }} transition={{ duration: 0.25 }}>
        <Button onClick={onTap} disabled={busy} aria-label="Tap to unwrap your gift">
          Tap to unwrap
        </Button>
        <p className="mt-2.5 text-center text-[13px] text-mist-dim">One gift per person · claim before the party ends</p>
        <CloseIn remainingMs={remainingMs} className="mt-1.5" />
        <AnimatePresence>
          {error && (
            <m.p
              role="alert"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-3 rounded-xl border border-gold/40 bg-evergreen-deep/70 px-4 py-3 text-center text-[14px] text-cream"
            >
              {error}
            </m.p>
          )}
        </AnimatePresence>
      </m.div>
    </PhoneShell>
  );
}

export function WaitingView({ corner }: { corner?: React.ReactNode }) {
  return (
    <PhoneShell corner={corner}>
      <Hero />
      <BoxStage phase="idle" />
      <div className="pb-2">
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-evergreen-line bg-evergreen-deep/60 px-5 py-4" role="status" aria-live="polite">
          <span className="relative flex h-3 w-3 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-gold" />
          </span>
          <p className="text-[16px] font-medium leading-snug text-cream">The gift drop starts soon, keep this page open</p>
        </div>
        <p className="mt-3 text-center text-[13px] text-mist-dim">It will open on its own when the host presses Start.</p>
      </div>
    </PhoneShell>
  );
}
