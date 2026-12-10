"use client";
import { useEffect, useRef } from "react";

/**
 * Gentle falling snow: small cream dots at low opacity on a single canvas.
 * Fills its positioned parent. Static (no motion) with prefers-reduced-motion.
 */
export function Snow({ density = 0.00006, maxFlakes = 140, className = "" }: { density?: number; maxFlakes?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    type Flake = { x: number; y: number; r: number; vy: number; vx: number; a: number; phase: number };
    let flakes: Flake[] = [];

    const make = (randomY: boolean): Flake => ({
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -6,
      r: 0.8 + Math.random() * 2.1,
      vy: 0.25 + Math.random() * 0.6,
      vx: (Math.random() - 0.5) * 0.25,
      a: 0.18 + Math.random() * 0.35,
      phase: Math.random() * Math.PI * 2,
    });

    const resize = () => {
      const rect = canvas.parentElement!.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(maxFlakes, Math.round(w * h * density));
      flakes = Array.from({ length: count }, () => make(true));
      if (reduce) draw();
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        ctx.globalAlpha = f.a;
        ctx.fillStyle = "#FBF6EC";
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    let last = performance.now();
    const step = (t: number) => {
      const dt = Math.min(3, (t - last) / 16.7);
      last = t;
      for (const f of flakes) {
        f.phase += 0.01 * dt;
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(f.phase) * 0.2) * dt;
        if (f.y > h + 6) Object.assign(f, make(false));
        if (f.x < -6) f.x = w + 6;
        if (f.x > w + 6) f.x = -6;
      }
      draw();
      raf = requestAnimationFrame(step);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement!);
    if (!reduce) raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [density, maxFlakes]);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`} />;
}
