"use client";
import type { Options } from "canvas-confetti";
import { CONFETTI_COLORS, COLORS } from "./brand";

type ConfettiFn = (opts?: Options) => Promise<null> | null;
let loader: Promise<ConfettiFn> | null = null;

/** Lazy-load canvas-confetti so it never blocks first paint. */
export function preloadConfetti() {
  if (!loader) loader = import("canvas-confetti").then((m) => m.default as unknown as ConfettiFn);
  return loader;
}

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

async function fire(opts: Options) {
  const c = await preloadConfetti();
  const r = reduced();
  c({
    colors: CONFETTI_COLORS,
    disableForReducedMotion: false,
    ...opts,
    particleCount: Math.round((opts.particleCount ?? 50) * (r ? 0.15 : 1)),
    ticks: r ? 80 : opts.ticks,
  });
}

/** Phone reveal burst. Origin is a viewport fraction (default: centre-ish). */
export function revealBurst(jackpot: boolean, origin = { x: 0.5, y: 0.42 }) {
  const r = reduced();
  fire({ particleCount: jackpot ? 160 : 70, spread: jackpot ? 110 : 75, startVelocity: jackpot ? 52 : 38, origin, scalar: 0.95 });
  if (r) return;
  if (jackpot) {
    setTimeout(() => fire({ particleCount: 90, angle: 60, spread: 70, origin: { x: 0, y: 0.7 } }), 250);
    setTimeout(() => fire({ particleCount: 90, angle: 120, spread: 70, origin: { x: 1, y: 0.7 } }), 250);
    setTimeout(() => fire({ particleCount: 140, spread: 160, startVelocity: 30, origin: { x: 0.5, y: 0.2 }, gravity: 0.7 }), 700);
    setTimeout(() => fire({ particleCount: 80, spread: 120, origin: { x: 0.5, y: 0.5 }, shapes: ["star"] }), 1100);
  } else {
    setTimeout(() => fire({ particleCount: 40, spread: 100, startVelocity: 25, origin, scalar: 0.8 }), 220);
  }
}

/** Projector: gold confetti rain for a few seconds. */
export function goldRain(durationMs = 3500) {
  const end = Date.now() + (reduced() ? 300 : durationMs);
  const colors = [COLORS.gold, COLORS.goldPale, COLORS.goldLight, COLORS.cream];
  const frame = () => {
    fire({ particleCount: 7, angle: 60, spread: 60, origin: { x: 0, y: 0.6 }, colors, scalar: 1.4 });
    fire({ particleCount: 7, angle: 120, spread: 60, origin: { x: 1, y: 0.6 }, colors, scalar: 1.4 });
    if (Date.now() < end) setTimeout(frame, 120);
  };
  frame();
}

/** Projector: jackpot celebration. */
export function jackpotBurst() {
  fire({ particleCount: 220, spread: 140, startVelocity: 60, origin: { x: 0.5, y: 0.55 }, scalar: 1.5 });
  setTimeout(() => goldRain(2500), 400);
}
