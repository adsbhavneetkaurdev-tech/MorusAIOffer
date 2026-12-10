"use client";
import { ClockIcon, SpeakerOffIcon, SpeakerOnIcon } from "./Icons";
import { formatClock } from "@/lib/useSession";

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "gold" | "cranberry";
  loading?: boolean;
};

const base =
  "relative inline-flex h-[58px] w-full select-none items-center justify-center gap-2 rounded-2xl px-6 text-[17px] font-semibold tracking-[0.01em] transition-[transform,filter,background-color] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70";

const variants = {
  gold: "bg-gold text-ink shadow-[0_10px_30px_-10px_rgba(212,168,75,0.7),inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-105",
  cranberry:
    "bg-cranberry text-cream shadow-[0_10px_24px_-10px_rgba(179,32,46,0.7),inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-cranberry-dark",
};

export function Button({ variant = "gold", loading, className = "", children, disabled, ...rest }: BtnProps) {
  return (
    <button {...rest} disabled={disabled || loading} aria-busy={loading || undefined} className={`${base} ${variants[variant]} ${className}`}>
      {loading ? (
        <>
          <span className="h-5 w-5 animate-spin rounded-full border-[2.5px] border-current border-t-transparent" aria-hidden="true" />
          <span>Sending…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function LinkButton({ variant = "gold", className = "", children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: "gold" | "cranberry" }) {
  return (
    <a {...rest} className={`${base} ${variants[variant]} ${className}`}>
      {children}
    </a>
  );
}

export function SoundToggle({ on, onToggle, className = "" }: { on: boolean; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      aria-label={on ? "Sound on. Tap to mute" : "Sound off. Tap to turn sound on"}
      className={`inline-flex h-12 w-12 items-center justify-center rounded-full border border-evergreen-line/70 bg-evergreen/60 text-mist backdrop-blur-sm transition-colors hover:text-cream ${className}`}
    >
      {on ? <SpeakerOnIcon size={20} /> : <SpeakerOffIcon size={20} />}
    </button>
  );
}

/** Small "Gifts close in mm:ss" line for phones. */
export function CloseIn({ remainingMs, suffix, className = "" }: { remainingMs: number | null; suffix?: string; className?: string }) {
  if (remainingMs === null) return null;
  const urgent = remainingMs <= 60_000;
  return (
    <p className={`flex items-center justify-center gap-1.5 text-[14px] font-medium ${urgent ? "text-gold-pale" : "text-mist"} ${className}`} role="timer" aria-live="off">
      <ClockIcon size={16} className={urgent ? "text-gold-pale" : "text-gold-light"} />
      <span>
        Gifts close in <span className="font-semibold tabular-nums text-cream">{formatClock(remainingMs)}</span>
        {suffix}
      </span>
    </p>
  );
}
