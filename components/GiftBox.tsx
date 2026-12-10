"use client";
import { m, useReducedMotion } from "framer-motion";

export type BoxPhase = "idle" | "shake" | "pop" | "open" | "lifted";

/**
 * Inline SVG gift: cranberry box, gold ribbon, gold bow.
 * phase: idle (gentle bob + wiggle) -> shake -> pop (bow pops) -> open (lid flies)
 * "lifted" is the static opened look: lid floating tilted above a glowing box.
 */
export function GiftBox({ size = 230, phase = "idle", uid = "g" }: { size?: number; phase?: BoxPhase; uid?: string }) {
  const reduce = useReducedMotion();
  const id = (s: string) => `${uid}-${s}`;
  const lifted = phase === "lifted";
  const opened = phase === "open" || lifted;
  const popped = phase === "pop" || phase === "open";

  const bodyAnim =
    phase === "idle"
      ? reduce
        ? {}
        : {
            y: [0, -7, 0, -7, 0],
            rotate: [0, 0, 0, 0, 0, -3.5, 3.5, -2.5, 2.5, 0],
          }
      : phase === "shake"
        ? reduce
          ? { rotate: [0, -2, 2, 0] }
          : { rotate: [0, -7, 7, -7, 7, -5, 5, 0], x: [0, -3, 3, -3, 3, -2, 2, 0], y: 0 }
        : { rotate: 0, x: 0, y: 0 };

  const bodyTransition =
    phase === "idle"
      ? { duration: 4.2, repeat: Infinity, ease: "easeInOut" as const, times: undefined }
      : phase === "shake"
        ? { duration: 0.42, repeat: Infinity, ease: "easeInOut" as const }
        : { duration: 0.2 };

  return (
    <m.svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      role="img"
      aria-label="A wrapped gift box with a gold bow"
      style={{ overflow: "visible" }}
      animate={bodyAnim}
      transition={bodyTransition}
    >
      <defs>
        <linearGradient id={id("box")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B3202E" />
          <stop offset="1" stopColor="#8E1824" />
        </linearGradient>
        <linearGradient id={id("boxSide")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.10" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.16" />
        </linearGradient>
        <linearGradient id={id("lid")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D23A48" />
          <stop offset="1" stopColor="#C8303E" />
        </linearGradient>
        <linearGradient id={id("gold")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F3D58C" />
          <stop offset="0.45" stopColor="#D4A84B" />
          <stop offset="1" stopColor="#B38A35" />
        </linearGradient>
        <linearGradient id={id("goldV")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#B38A35" />
          <stop offset="0.35" stopColor="#E2BC63" />
          <stop offset="0.6" stopColor="#D4A84B" />
          <stop offset="1" stopColor="#A88032" />
        </linearGradient>
        <radialGradient id={id("inner")} cx="0.5" cy="0" r="0.8">
          <stop offset="0" stopColor="#FFF3CF" stopOpacity="1" />
          <stop offset="1" stopColor="#F3D58C" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* ground shadow */}
      <ellipse cx="120" cy="226" rx="86" ry="9" fill="#000" opacity="0.22" />

      {/* light from inside once open */}
      <m.ellipse
        cx="120"
        cy="104"
        rx="80"
        ry="16"
        fill={`url(#${id("inner")})`}
        initial={false}
        animate={{ opacity: opened ? 1 : 0, scaleY: opened ? 1 : 0.2 }}
        transition={{ duration: 0.35 }}
        style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}
      />

      {/* box body */}
      <rect x="38" y="104" width="164" height="118" rx="10" fill={`url(#${id("box")})`} />
      <rect x="38" y="104" width="164" height="118" rx="10" fill={`url(#${id("boxSide")})`} />
      <rect x="38" y="104" width="164" height="12" fill="#000" opacity="0.18" />
      <m.rect
        x="108"
        y="104"
        width="24"
        height="118"
        fill={`url(#${id("goldV")})`}
        initial={false}
        animate={popped ? { scaleX: [1, 1.5, 0], opacity: [1, 1, 0] } : { scaleX: 1, opacity: 1 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}
      />

      {/* lid + bow fly off together */}
      <m.g
        initial={false}
        animate={
          lifted
            ? { y: -44, x: 30, rotate: 16, opacity: 1 }
            : opened
            ? reduce
              ? { y: -60, opacity: 0 }
              : { y: [-0, -40, -190], x: [0, 8, 46], rotate: [0, -10, 28], opacity: [1, 1, 0] }
            : { y: 0, x: 0, rotate: 0, opacity: 1 }
        }
        transition={opened ? { duration: 0.75, ease: [0.2, 0.7, 0.3, 1], times: [0, 0.3, 1] } : { duration: 0.3 }}
        style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}
      >
        <rect x="28" y="76" width="184" height="36" rx="8" fill={`url(#${id("lid")})`} />
        <rect x="28" y="76" width="184" height="6" rx="3" fill="#fff" opacity="0.12" />
        <rect x="28" y="104" width="184" height="8" rx="4" fill="#000" opacity="0.12" />
        <rect x="106" y="76" width="28" height="36" fill={`url(#${id("goldV")})`} />

        {/* bow */}
        <m.g
          initial={false}
          animate={popped && !opened ? { scale: [1, 1.32, 1.12] } : { scale: 1 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          style={{ transformBox: "fill-box", transformOrigin: "50% 80%" }}
        >
          {/* tails */}
          <path d="M114 78 L96 104 L106 101 L110 112 L122 80 Z" fill="#B38A35" />
          <path d="M126 78 L144 104 L134 101 L130 112 L118 80 Z" fill="#C59A40" />
          {/* loops */}
          <path d="M120 76 C 100 40, 58 40, 66 64 C 71 80, 100 80, 120 76 Z" fill={`url(#${id("gold")})`} />
          <path d="M120 76 C 140 40, 182 40, 174 64 C 169 80, 140 80, 120 76 Z" fill={`url(#${id("gold")})`} />
          <path d="M118 74 C 104 54, 80 52, 82 64 C 84 72, 102 74, 118 74 Z" fill="#A88032" opacity="0.55" />
          <path d="M122 74 C 136 54, 160 52, 158 64 C 156 72, 138 74, 122 74 Z" fill="#A88032" opacity="0.55" />
          {/* knot */}
          <rect x="109" y="62" width="22" height="18" rx="6" fill="#E2BC63" />
          <rect x="112" y="64" width="9" height="4" rx="2" fill="#FFF3CF" opacity="0.7" />
        </m.g>
      </m.g>
    </m.svg>
  );
}

/** Burst of light rays (sits behind the box). */
export function LightRays({ show, size = 420 }: { show: boolean; size?: number }) {
  const reduce = useReducedMotion();
  const rays = Array.from({ length: 14 }, (_, i) => (i * 360) / 14);
  return (
    <m.svg
      width={size}
      height={size}
      viewBox="-100 -100 200 200"
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      initial={false}
      animate={show ? { opacity: 1, scale: 1, rotate: reduce ? 0 : 20 } : { opacity: 0, scale: 0.3, rotate: 0 }}
      transition={show ? { opacity: { duration: 0.3 }, scale: { duration: 0.6, ease: "easeOut" }, rotate: { duration: 8, ease: "linear" } } : { duration: 0.2 }}
    >
      <defs>
        <radialGradient id="ray-fade" cx="0" cy="0" r="100" gradientUnits="userSpaceOnUse">
          <stop offset="0.1" stopColor="#FFF3CF" stopOpacity="0.85" />
          <stop offset="1" stopColor="#F3D58C" stopOpacity="0" />
        </radialGradient>
      </defs>
      {rays.map((a) => (
        <path key={a} d="M0 0 L-7 -100 L7 -100 Z" fill="url(#ray-fade)" transform={`rotate(${a})`} />
      ))}
    </m.svg>
  );
}
