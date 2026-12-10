"use client";
import { useEffect, useState } from "react";

export const STAGE_W = 1920;
export const STAGE_H = 1080;

/** Renders a fixed 1920x1080 stage, scaled to fit (letterboxed) any viewport. */
export function ScaledStage({ children, scale: fixedScale }: { children: React.ReactNode; scale?: number }) {
  const [scale, setScale] = useState(fixedScale ?? 0);

  useEffect(() => {
    if (fixedScale) return;
    const fit = () => setScale(Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [fixedScale]);

  const s = fixedScale ?? scale;
  const box = (
    <div style={{ width: STAGE_W * s, height: STAGE_H * s }} className="relative overflow-hidden">
      <div style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${s})`, transformOrigin: "0 0", visibility: s ? "visible" : "hidden" }} className="absolute left-0 top-0">
        {children}
      </div>
    </div>
  );
  if (fixedScale) return box;
  return <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-evergreen-deep">{box}</div>;
}
