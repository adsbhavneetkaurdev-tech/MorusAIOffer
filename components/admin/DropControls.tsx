"use client";
/**
 * Start / stop / extend / reset the gift drop from /admin.
 * Uses POST /api/admin/drop. The projector and phones follow within seconds.
 */
import { useEffect, useRef, useState } from "react";
import type { SessionResponse } from "@/lib/types";
import { formatClock } from "@/lib/useSession";
import { ExpandIcon, PlayIcon, ResetIcon } from "../Icons";

type Action = "start" | "restart" | "end" | "extend" | "reset";

export function DropControls({
  session,
  hostKey,
  onChange,
}: {
  session: SessionResponse;
  hostKey: string;
  onChange: (s: SessionResponse) => void;
}) {
  // Server-synced clock: offset between the server and this computer.
  const offset = useRef(0);
  useEffect(() => {
    offset.current = session.serverNow - Date.now();
  }, [session.serverNow]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const endsAt = session.endsAt ? Date.parse(session.endsAt) : null;
  const remaining = endsAt === null ? null : Math.max(0, endsAt - (now + offset.current));
  const status = endsAt === null ? "waiting" : remaining! > 0 ? "live" : "closed";

  const defaultMinutes = Math.round(session.countdownSeconds / 60);
  const [minutes, setMinutes] = useState<string>(String(defaultMinutes));
  const touched = useRef(false);
  useEffect(() => {
    if (!touched.current) setMinutes(String(defaultMinutes));
  }, [defaultMinutes]);

  const [busy, setBusy] = useState<Action | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 8000);
    return () => clearTimeout(t);
  }, [msg]);

  const mins = Number(minutes);
  const minutesOk = Number.isFinite(mins) && mins >= 1 && mins <= 120;

  const run = async (action: Action, body: Record<string, unknown> = {}, okText?: string) => {
    setBusy(action);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/drop", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-host-key": hostKey },
        body: JSON.stringify({ action, ...body }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message || "Something went wrong. Try again.");
      onChange(json as SessionResponse);
      if (okText) setMsg({ ok: true, text: okText });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Could not reach the server." });
    } finally {
      setBusy(null);
    }
  };

  const btn =
    "inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
  const secondary = `${btn} border-2 border-[#E4DAC6] bg-white text-ink hover:border-evergreen`;

  const statusLabel = status === "waiting" ? "Not started" : status === "live" ? "Live now" : "Closed";
  const lastMinute = status === "live" && remaining !== null && remaining <= 60_000;

  return (
    <section className="rounded-3xl bg-evergreen p-5 text-cream sm:p-6" aria-labelledby="drop-h">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-8">
        {/* status + clock */}
        <div className="lg:min-w-[240px]">
          <h2 id="drop-h" className="eyebrow text-[12px] text-gold-light">
            Drop controls
          </h2>
          <div className="mt-2 flex items-center gap-3">
            <span
              className={`inline-flex h-8 items-center rounded-full px-3 text-[13px] font-semibold ${
                status === "live" ? "bg-cranberry text-cream" : status === "closed" ? "bg-cream/15 text-mist" : "bg-gold text-ink"
              }`}
            >
              {status === "live" && <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-cream motion-reduce:animate-none" />}
              {statusLabel}
            </span>
          </div>
          <p
            className={`mt-2 font-display text-[56px] font-bold leading-none tabular-nums ${lastMinute ? "text-gold-pale" : "text-cream"}`}
            aria-live="off"
          >
            {status === "waiting" ? formatClock(minutesOk ? mins * 60_000 : session.countdownSeconds * 1000) : formatClock(remaining)}
          </p>
          <p className="mt-1 text-[13px] text-mist">
            {status === "waiting"
              ? "Phones show a waiting screen until you start."
              : status === "live"
                ? `Gifts close at ${new Date(endsAt! - offset.current).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })}.`
                : "New guests can't unwrap. Guests who already unwrapped can still claim."}
          </p>
        </div>

        {/* actions */}
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {status !== "live" ? (
            <div className="flex flex-wrap items-end gap-3">
              <label className="block">
                <span className="block text-[13px] font-semibold text-mist">Countdown (minutes)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={120}
                  value={minutes}
                  onChange={(e) => {
                    touched.current = true;
                    setMinutes(e.target.value);
                  }}
                  className="mt-1 h-12 w-28 rounded-2xl border-2 border-evergreen-line bg-evergreen-deep px-3 text-[18px] font-semibold tabular-nums text-cream focus:border-gold focus:outline-none"
                />
              </label>
              <button
                type="button"
                disabled={!!busy || !minutesOk}
                onClick={() => run("start", { minutes: mins }, "The drop is live. The projector and phones update within a few seconds.")}
                className={`${btn} bg-gold text-ink hover:bg-gold-light`}
              >
                <PlayIcon size={16} /> {busy === "start" ? "Starting…" : status === "closed" ? `Reopen for ${minutesOk ? mins : "…"} min` : "Start the gift drop"}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={!!busy} onClick={() => run("extend", { minutes: 1 }, "Added 1 minute.")} className={secondary}>
                + 1 min
              </button>
              <button type="button" disabled={!!busy} onClick={() => run("extend", { minutes: 5 }, "Added 5 minutes.")} className={secondary}>
                + 5 min
              </button>
              <button
                type="button"
                disabled={!!busy || (remaining ?? 0) <= 61_000}
                onClick={() => run("extend", { minutes: -1 }, "Took 1 minute off.")}
                className={secondary}
              >
                − 1 min
              </button>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => {
                  if (window.confirm(`Restart the countdown from ${defaultMinutes}:00? Gifts already given stay as they are.`)) {
                    run("restart", { minutes: defaultMinutes }, "Countdown restarted.");
                  }
                }}
                className={secondary}
              >
                <ResetIcon size={16} /> Restart timer
              </button>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => {
                  if (window.confirm("End the gift drop now? New guests won't be able to unwrap. People who already unwrapped can still claim.")) {
                    run("end", {}, "The drop is closed.");
                  }
                }}
                className={`${btn} bg-cranberry text-cream hover:bg-cranberry-light`}
              >
                End now
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-evergreen-line pt-3">
            <button
              type="button"
              disabled={!!busy}
              onClick={() => {
                if (
                  window.confirm(
                    "Reset for a new round?\n\nThe counter goes back to 0 and every prize is available again. Leads collected so far are archived in the database (not deleted) and leave this table.",
                  )
                ) {
                  run("reset", {}, "Reset done. Ready for a new round.");
                }
              }}
              className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-2xl border border-evergreen-line px-4 text-[14px] font-semibold text-cream hover:bg-evergreen-line/50 disabled:opacity-50"
            >
              <ResetIcon size={15} /> {busy === "reset" ? "Resetting…" : "Reset for a new round"}
            </button>
            <a
              href={`/screen?host=${encodeURIComponent(hostKey)}`}
              target="_blank"
              rel="noopener"
              className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-2xl border border-evergreen-line px-4 text-[14px] font-semibold text-cream hover:bg-evergreen-line/50"
            >
              <ExpandIcon size={15} /> Open projector screen
            </a>
            {msg && (
              <p role={msg.ok ? "status" : "alert"} className={`text-[14px] font-medium ${msg.ok ? "text-gold-pale" : "text-[#FFB4B4]"}`}>
                {msg.text}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
