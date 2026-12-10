"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiRequestError } from "@/lib/api";
import { goldRain, jackpotBurst, preloadConfetti } from "@/lib/confetti";
import { sound } from "@/lib/sound";
import { useSession } from "@/lib/useSession";
import { DownloadIcon, ExpandIcon, PlayIcon, ResetIcon, SpeakerOffIcon, SpeakerOnIcon } from "../Icons";
import { ProjectorView } from "./ProjectorView";
import { ScaledStage } from "./ScaledStage";


function toggleFullscreen() {
  const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  if (d.fullscreenElement || d.webkitFullscreenElement) {
    (d.exitFullscreen?.bind(d) ?? d.webkitExitFullscreen?.bind(d))?.();
  } else {
    (el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el))?.();
  }
}

export function ProjectorScreen() {
  const session = useSession(3000);
  const { data, status, remainingMs } = session;
  const [hostKey, setHostKey] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState(process.env.NEXT_PUBLIC_SITE_URL || "");
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [busy, setBusy] = useState(false);
  const [hostMsg, setHostMsg] = useState<string | null>(null);
  const [audioReady, setAudioReady] = useState(false);
  const [jackpotBanner, setJackpotBanner] = useState(false);
  const [closedOverlay, setClosedOverlay] = useState(false);
  const [bonusToast, setBonusToast] = useState(false);
  const prevBonus = useRef<number | null>(null);
  const bonusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lastSec = useRef<number | null>(null);
  const sawLive = useRef(false);
  const prevCount = useRef<number | null>(null);
  const prevJackpot = useRef<boolean | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setHostKey(params.get("host"));
    if (!process.env.NEXT_PUBLIC_SITE_URL) setQrUrl(window.location.origin);
    void preloadConfetti();

    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "f" || e.key === "F") && !(e.target instanceof HTMLInputElement)) toggleFullscreen();
    };
    // Any interaction with the projector laptop unlocks audio (browser rule).
    const unlock = () => {
      sound.unlock();
      setAudioReady(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // Reset local effects when a new session appears (host reset).
  useEffect(() => {
    if (!data) return;
    if (sessionIdRef.current && sessionIdRef.current !== data.sessionId) {
      prevCount.current = null;
      prevJackpot.current = null;
      prevBonus.current = null;
      setBonusToast(false);
      sawLive.current = false;
      lastSec.current = null;
      setClosedOverlay(false);
      setJackpotBanner(false);
    }
    sessionIdRef.current = data.sessionId;
  }, [data]);

  // Ticking / jingles / closing chime, driven by the server-synced clock.
  useEffect(() => {
    if (status === "live" && remainingMs !== null) {
      sawLive.current = true;
      const sec = Math.ceil(remainingMs / 1000);
      if (sec !== lastSec.current) {
        if (lastSec.current !== null) {
          if (sec <= 10) sound.jingle(10 - sec);
          else if (sec <= 60) sound.tick(1, sec % 2 === 0);
          else sound.tick(0, sec % 2 === 0);
        }
        lastSec.current = sec;
      }
    } else if (status === "closed" && sawLive.current && lastSec.current !== 0) {
      lastSec.current = 0;
      sound.closingChime();
      goldRain(4500);
      setClosedOverlay(true);
    }
  }, [status, remainingMs]);

  // Overlay fades after a while so the "Thanks for playing" card stays visible.
  useEffect(() => {
    if (!closedOverlay) return;
    const t = setTimeout(() => setClosedOverlay(false), 14000);
    return () => clearTimeout(t);
  }, [closedOverlay]);

  // New unwraps -> sparkle. Jackpot -> fanfare + banner.
  useEffect(() => {
    if (!data) return;
    const c = data.claimedCount;
    if (prevCount.current !== null && c > prevCount.current) {
      const n = Math.min(3, c - prevCount.current);
      for (let i = 0; i < n; i++) setTimeout(() => sound.sparkle(c + i), i * 280);
    }
    prevCount.current = c;

    if (prevJackpot.current === false && data.jackpotUnwrapped) {
      sound.fanfare();
      jackpotBurst();
      setJackpotBanner(true);
      setTimeout(() => setJackpotBanner(false), 9000);
    }
    prevJackpot.current = data.jackpotUnwrapped;

    if (prevBonus.current !== null && data.bonusCount > prevBonus.current) {
      setTimeout(() => sound.bonusChime(), 450);
      setBonusToast(true);
      if (bonusTimer.current) clearTimeout(bonusTimer.current);
      bonusTimer.current = setTimeout(() => setBonusToast(false), 6000);
    }
    prevBonus.current = data.bonusCount;
  }, [data]);

  useEffect(() => {
    sound.setMuted(muted);
  }, [muted]);
  useEffect(() => {
    if (!hostMsg) return;
    const t = setTimeout(() => setHostMsg(null), 8000);
    return () => clearTimeout(t);
  }, [hostMsg]);
  useEffect(() => {
    sound.setVolume(volume);
  }, [volume]);

  const start = useCallback(async () => {
    if (!hostKey) return;
    sound.unlock(); // the Start click is the gesture that unlocks audio
    setAudioReady(true);
    setBusy(true);
    setHostMsg(null);
    try {
      // No duration: the server uses the countdown length saved in /admin.
      session.setData(await api.startSession(hostKey));
      sound.sparkle();
    } catch (e) {
      setHostMsg(e instanceof ApiRequestError ? e.body.message : "Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }, [hostKey, session]);

  const reset = useCallback(async () => {
    if (!hostKey) return;
    if (!window.confirm("Reset the countdown and the whole prize inventory? Use this after a rehearsal.")) return;
    setBusy(true);
    setHostMsg(null);
    try {
      session.setData(await api.resetSession(hostKey));
      setHostMsg("Reset done. Ready for the real thing.");
    } catch (e) {
      setHostMsg(e instanceof ApiRequestError ? e.body.message : "Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }, [hostKey, session]);

  const ctrl =
    "inline-flex h-12 min-w-12 items-center justify-center gap-2 rounded-xl border border-evergreen-line bg-evergreen/80 px-4 text-[15px] font-semibold text-cream transition-colors hover:bg-evergreen-line/60 disabled:opacity-50";

  return (
    <>
      <ScaledStage>
        <ProjectorView
          status={status}
          remainingMs={remainingMs}
          count={data?.claimedCount ?? 0}
          qrUrl={qrUrl || "https://example.com"}
          showJackpotBanner={jackpotBanner}
          showClosedOverlay={closedOverlay}
          showBonusToast={bonusToast}
          bonusCount={data?.bonusCount ?? 0}
          offers={data?.offers}
          prizes={data?.prizes}
          bonusTotal={data?.bonusTotal}
        />
      </ScaledStage>

      {hostKey !== null && (
        <div className={`fixed bottom-3 right-3 z-50 flex max-w-[calc(100vw-24px)] flex-wrap items-center justify-end gap-2 rounded-2xl bg-evergreen-deep/70 p-2 ${data?.storeKind === "memory" || session.error ? "opacity-100" : "opacity-40"} backdrop-blur transition-opacity duration-300 hover:opacity-100 focus-within:opacity-100`}>
          {data?.storeKind === "memory" && (
            <span className="max-w-[360px] rounded-lg bg-cranberry px-3 py-1.5 text-[13px] font-medium leading-snug text-cream">
              Test mode: no shared database. On Vercel the timer will flicker. Connect Upstash Redis (see README).
            </span>
          )}
          {session.error && <span className="px-2 text-[14px] font-medium text-gold-pale">Reconnecting to the server…</span>}
          {hostMsg && <span className="px-2 text-[14px] text-gold-pale">{hostMsg}</span>}
          {!audioReady && <span className="px-2 text-[13px] text-mist">Click anywhere to enable sound</span>}
          {status !== "live" && (
            <button type="button" onClick={start} disabled={busy} className={`${ctrl} border-gold/60 bg-gold text-ink hover:bg-gold-light`}>
              <PlayIcon size={16} /> {status === "closed" ? "Start again" : "Start the gift drop"}
            </button>
          )}
          <button type="button" onClick={reset} disabled={busy} className={ctrl} aria-label="Reset countdown and inventory">
            <ResetIcon size={16} /> Reset
          </button>
          <button type="button" onClick={() => setMuted((v) => !v)} className={ctrl} aria-pressed={muted} aria-label={muted ? "Unmute" : "Mute"}>
            {muted ? <SpeakerOffIcon size={18} /> : <SpeakerOnIcon size={18} />}
          </button>
          <label className="flex h-12 items-center gap-2 rounded-xl border border-evergreen-line bg-evergreen/80 px-3 text-[13px] text-mist">
            <span className="sr-only">Volume</span>
            <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="w-24 accent-gold" />
          </label>
          <a href={`/admin?key=${encodeURIComponent(hostKey)}`} target="_blank" rel="noopener" className={ctrl} aria-label="Open the leads dashboard" title="Leads dashboard (opens in a new tab)">
            <DownloadIcon size={18} />
          </a>
          <button type="button" onClick={toggleFullscreen} className={ctrl} aria-label="Toggle fullscreen (F)" title="Fullscreen (F)">
            <ExpandIcon size={18} />
          </button>
        </div>
      )}
    </>
  );
}
