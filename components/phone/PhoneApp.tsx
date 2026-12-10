"use client";
/**
 * Phone flow state machine:
 *   boot -> waiting -> ready (unwrap) -> reveal -> form -> confirmed
 *                         \-> closed
 * The prize is ALWAYS decided by POST /api/unwrap (server). The browser only
 * remembers the answer (localStorage) so a refresh shows the same gift.
 */
import { m } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiRequestError, withRetry } from "@/lib/api";
import { preloadConfetti } from "@/lib/confetti";
import type { PublicConfig } from "@/lib/config";
import { clearResult, getDeviceId, loadResult, loadSoundPref, saveResult, saveSoundPref, type CachedResult } from "@/lib/device";
import { bonusWithCopy } from "@/lib/prizes";
import { prizeWithCopy } from "@/lib/settings";
import { sound } from "@/lib/sound";
import { useSession } from "@/lib/useSession";
import type { BoxPhase } from "../GiftBox";
import { GiftBox } from "../GiftBox";
import { SoundToggle } from "../ui";
import { ClaimFormView } from "./ClaimFormView";
import { ClosedView } from "./ClosedView";
import { ConfirmationView } from "./ConfirmationView";
import { PhoneShell } from "./PhoneShell";
import { RevealView } from "./RevealView";
import { UnwrapView, WaitingView } from "./UnwrapView";

type View = "boot" | "waiting" | "ready" | "reveal" | "form" | "confirmed" | "closed";

export function PhoneApp({ config }: { config: PublicConfig }) {
  const session = useSession((d) => (!d || d.status === "waiting" ? 3000 : d.status === "live" ? 5000 : 15000));
  const [view, setView] = useState<View>("boot");
  const [result, setResult] = useState<CachedResult | null>(null);
  const [opening, setOpening] = useState(false);
  const [unwrapError, setUnwrapError] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const deviceId = useRef<string>("");
  const sessionMismatch = useRef(0);
  const lastCounted = useRef<unknown>(null);

  useEffect(() => {
    deviceId.current = getDeviceId();
    const pref = loadSoundPref();
    setSoundOn(pref);
    sound.setMuted(!pref);
  }, []);

  const { data, status } = session;

  // Decide / update the view whenever the session changes.
  useEffect(() => {
    if (!data) return;
    // A host reset creates a new sessionId: forget rehearsal results.
    let current = result;
    if (current && current.sessionId !== data.sessionId) {
      // Only forget a gift after the new session is confirmed twice in a row.
      if (lastCounted.current !== data) {
        lastCounted.current = data;
        sessionMismatch.current++;
      }
      if (sessionMismatch.current < 2) return;
      sessionMismatch.current = 0;
      clearResult();
      current = null;
      setResult(null);
      setOpening(false);
      setView(status === "live" ? "ready" : status === "closed" ? "closed" : "waiting");
      return;
    }
    sessionMismatch.current = 0;
    if (view === "boot") {
      const cached = loadResult();
      if (cached && cached.sessionId === data.sessionId) {
        setResult(cached);
        setView(cached.code ? "confirmed" : "reveal");
      } else {
        if (cached) clearResult();
        setView(status === "live" ? "ready" : status === "closed" ? "closed" : "waiting");
      }
      return;
    }
    if (view === "waiting" && status === "live") setView("ready");
    if (view === "waiting" && status === "closed") setView("closed");
    if (view === "ready" && status === "closed" && !opening) setView("closed");
    if (view === "closed" && status === "live" && !current) setView("ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, status]);

  useEffect(() => {
    if (view === "ready") void preloadConfetti();
    window.scrollTo({ top: 0 });
  }, [view]);

  const toggleSound = useCallback(() => {
    setSoundOn((on) => {
      const next = !on;
      saveSoundPref(next);
      sound.setMuted(!next);
      if (next) {
        sound.unlock();
        setTimeout(() => sound.sparkle(), 30);
      }
      return next;
    });
  }, []);

  const unwrap = useCallback(async () => {
    if (opening) return;
    sound.unlock(); // the tap is the user gesture that unlocks audio
    setUnwrapError(null);
    setOpening(true);
    try {
      const r = await withRetry(() => api.unwrap(deviceId.current));
      const cached: CachedResult = {
        sessionId: r.sessionId,
        prizeId: r.prizeId,
        isJackpot: r.isJackpot,
        position: r.position,
        bonusId: r.bonusId,
        code: r.code,
        bonusCode: r.bonusCode,
      };
      saveResult(cached);
      setResult(cached);
    } catch (e) {
      setOpening(false);
      if (e instanceof ApiRequestError && e.body.error === "closed") return setView("closed");
      if (e instanceof ApiRequestError && e.body.error === "not_started") {
        void session.refresh();
        return setView("waiting");
      }
      setUnwrapError("The Wi-Fi elves dropped the connection. Please tap again.");
    }
  }, [opening, session]);

  const onPhase = useCallback(
    (p: BoxPhase) => {
      if (p === "shake") sound.rustle(0.8);
      if (p === "pop") sound.pop();
      if (p === "open") {
        sound.revealChime(!!result?.isJackpot);
        // the bonus card pops in a moment after the reveal
        if (result?.bonusId) setTimeout(() => sound.bonusChime(), 1900);
      }
    },
    [result],
  );

  const corner = <SoundToggle on={soundOn} onToggle={toggleSound} />;
  const prize = result ? prizeWithCopy(result.prizeId, data?.prizes) : null;
  // Live wording from /admin (falls back to lib/prizes.ts defaults).
  const bonus = result?.bonusId ? bonusWithCopy(result.bonusId, data?.offers) : null;

  let content: React.ReactNode;
  switch (view) {
    case "boot":
      content = (
        <PhoneShell corner={corner}>
          <div className="flex flex-1 items-center justify-center" aria-busy="true" aria-label="Loading your gift">
            <GiftBox phase="idle" uid="boot" />
          </div>
          {session.error && <p className="pb-6 text-center text-[14px] text-mist">Connecting to the North Pole… hang tight.</p>}
        </PhoneShell>
      );
      break;
    case "waiting":
      content = <WaitingView corner={corner} />;
      break;
    case "ready":
      content = (
        <UnwrapView
          remainingMs={session.remainingMs}
          opening={opening}
          result={result}
          onTap={unwrap}
          onPhase={onPhase}
          onOpened={() => {
            setOpening(false);
            setView("reveal");
          }}
          error={unwrapError}
          corner={corner}
        />
      );
      break;
    case "reveal":
      content = prize && (
        <RevealView prize={prize} bonus={bonus} remainingMs={session.remainingMs} onClaim={() => setView(result?.code ? "confirmed" : "form")} corner={corner} />
      );
      break;
    case "form":
      content = prize && (
        <ClaimFormView
          prize={prize}
          bonus={bonus}
          onSubmit={async (values) => {
            try {
              const { code, bonusCode } = await withRetry(() => api.claim({ deviceId: deviceId.current, ...values }));
              const next = { ...result!, code, bonusCode };
              saveResult(next);
              setResult(next);
              setView("confirmed");
            } catch (e) {
              if (e instanceof ApiRequestError) {
                if (e.body.error === "validation") return { fields: e.body.fields, message: undefined };
                if (e.body.error === "no_gift") {
                  // The host reset the drop after this phone unwrapped (rehearsal).
                  clearResult();
                  setResult(null);
                  setView(status === "live" ? "ready" : status === "closed" ? "closed" : "waiting");
                  return;
                }
                return { message: e.body.message };
              }
              return { message: "We couldn't reach the server. Check your connection and tap Claim again." };
            }
          }}
        />
      );
      break;
    case "confirmed":
      content = prize && result?.code && (
        <ConfirmationView prize={prize} code={result.code} bonus={bonus} bonusCode={result.bonusCode} bookingUrl={config.bookingUrl} contactEmail={config.contactEmail} corner={corner} />
      );
      break;
    case "closed":
      content = <ClosedView bookingUrl={config.bookingUrl} contactEmail={config.contactEmail} corner={corner} />;
      break;
  }

  return (
    <m.div
      key={view === "boot" ? "boot" : view}
      initial={{ opacity: view === "boot" ? 1 : 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
      className="flex min-h-[100dvh] flex-col"
    >
      {content}
    </m.div>
  );
}
