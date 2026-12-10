"use client";
/**
 * Polls GET /api/session and exposes a clock that is CORRECTED to the server
 * clock, so the projector and every phone count down to the same endsAt.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { SessionResponse, SessionStatus } from "./types";

export interface LiveSession {
  data: SessionResponse | null;
  /** ms remaining until endsAt (server-corrected); null before start */
  remainingMs: number | null;
  /** status recomputed locally every tick (flips to "closed" exactly at 0) */
  status: SessionStatus | "loading";
  error: boolean;
  refresh: () => Promise<SessionResponse | null>;
  setData: (d: SessionResponse) => void;
}

export function useSession(pollMs: number | ((s: SessionResponse | null) => number)): LiveSession {
  const [data, setDataState] = useState<SessionResponse | null>(null);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const offsetRef = useRef(0);
  const dataRef = useRef<SessionResponse | null>(null);
  const seq = useRef(0);
  const applied = useRef(0);
  const failures = useRef(0);

  const setData = useCallback((d: SessionResponse) => {
    applied.current = seq.current;
    // Half the request latency is ignored: precision of ~100ms is plenty here.
    offsetRef.current = d.serverNow - Date.now();
    dataRef.current = d;
    setDataState(d);
    setError(false);
  }, []);

  const refresh = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const d = await api.getSession();
      // A slow, older response must never overwrite a newer one.
      if (mine < applied.current) return dataRef.current;
      applied.current = mine;
      failures.current = 0;
      setData(d);
      return d;
    } catch {
      // One dropped request on event Wi-Fi is normal: only flag repeated failures.
      if (++failures.current >= 2) setError(true);
      return null;
    }
  }, [setData]);

  // Polling loop (re-reads the interval each round so it can adapt to status).
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await refresh();
      if (!alive) return;
      const ms = typeof pollMs === "function" ? pollMs(dataRef.current) : pollMs;
      timer = setTimeout(loop, document.hidden ? Math.max(ms, 10000) : ms);
    };
    loop();
    const onVisible = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh]);

  // Local 4Hz clock for a smooth countdown between polls.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const serverNow = now + offsetRef.current;
  const endsAt = data?.endsAt ? Date.parse(data.endsAt) : null;
  const remainingMs = endsAt === null ? null : Math.max(0, endsAt - serverNow);

  let status: LiveSession["status"] = "loading";
  if (data) {
    if (endsAt === null) status = "waiting";
    else status = remainingMs! > 0 ? "live" : "closed";
  }

  return { data, remainingMs, status, error, refresh, setData };
}

/** 593_400 -> "9:54" (rounds up so it never shows 0:00 while still open) */
export function formatClock(ms: number | null): string {
  if (ms === null) return "--:--";
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
