"use client";
/**
 * Edit the drop rules and the Morus AI prizes from /admin:
 * countdown length, jackpot position, expected guests, quantities and wording.
 * Saved to the database (PUT /api/admin/settings), kept across Resets.
 */
import { useEffect, useState } from "react";
import type { InventoryRow } from "@/lib/admin";
import type { BonusId, OfferCopy } from "@/lib/prizes";
import { PRIZE_COPY_FIELDS, PRIZE_FIELD_LIMITS, type DropSettings, type PrizeCopyField } from "@/lib/settings";

const PRIZE_FIELDS: { key: PrizeCopyField; label: string; hint: string }[] = [
  { key: "headline", label: "Big reveal text", hint: "Huge gold text on the phone" },
  { key: "short", label: "Phone pill", hint: "Claim form + confirmation" },
  { key: "pill", label: "Projector pill", hint: "Prize chips on the big screen" },
  { key: "label", label: "Name in leads & CSV", hint: "Full official name" },
];

const PRIZE_TITLES: Record<string, string> = { jackpot: "Jackpot", "6m": "6 months", "3m": "3 months", "1m": "1 month" };

const equal = (a: DropSettings, b: DropSettings) => JSON.stringify(a) === JSON.stringify(b);

export function SettingsEditor({
  settings,
  defaults,
  prizeInventory,
  bonusInventory,
  offers,
  hostKey,
  onSaved,
}: {
  settings: DropSettings;
  defaults: DropSettings;
  prizeInventory: InventoryRow[];
  bonusInventory: InventoryRow[];
  offers: OfferCopy[];
  hostKey: string;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<DropSettings>(settings);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = !equal(draft, settings);
  const isDefault = equal(settings, defaults);

  // Follow saved values (e.g. another tab) unless there are unsaved edits here.
  const savedKey = JSON.stringify(settings);
  useEffect(() => {
    if (!dirty) setDraft(JSON.parse(savedKey));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);

  const send = async (body: object, okText: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-host-key": hostKey },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message || "Could not save. Try again.");
      setDraft(json.settings);
      setMsg({ ok: true, text: okText });
      onSaved();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Could not save. Try again." });
    } finally {
      setBusy(false);
    }
  };

  const setNum = (k: "countdownMinutes" | "jackpotPosition" | "expectedGuests", v: string) =>
    setDraft((d) => ({ ...d, [k]: v === "" ? ("" as unknown as number) : Number(v) }));

  const textProblem = draft.prizes.some((p) => PRIZE_COPY_FIELDS.some((f) => !p[f].trim() || p[f].length > PRIZE_FIELD_LIMITS[f]));
  const numProblem =
    ![draft.countdownMinutes, draft.jackpotPosition, draft.expectedGuests].every((n) => Number.isInteger(n) && n >= 1) ||
    draft.prizes.some((p) => !Number.isInteger(p.quantity) || p.quantity < 0) ||
    Object.values(draft.bonusQty).some((q) => !Number.isInteger(q) || q < 0);

  const input =
    "mt-1 h-11 w-full rounded-xl border-2 border-[#E4DAC6] bg-white px-3 text-[15px] focus:border-evergreen focus:outline-none";
  const numInput = `${input} tabular-nums`;

  return (
    <form
      className="mt-6 rounded-3xl bg-white p-4 sm:p-6"
      aria-labelledby="settings-h"
      onSubmit={(e) => {
        e.preventDefault();
        if (!dirty || textProblem || numProblem) return;
        send({ settings: draft }, "Saved. The projector and phones update within about 15 seconds.");
      }}
    >
      <h2 id="settings-h" className="font-display text-[22px] font-bold text-evergreen">
        Drop settings &amp; Morus AI prizes
      </h2>
      <p className="mt-1 max-w-[760px] text-[14px] leading-relaxed text-[#5c5747]">
        Change the timer, the jackpot rule, how many of each gift exist and how prizes are worded. Saved settings stay after a Reset.
        Quantities can&rsquo;t go below what has already been given out this round.
      </p>

      {/* rules */}
      <fieldset className="mt-5 grid gap-4 sm:grid-cols-3">
        <legend className="sr-only">Rules</legend>
        <label className="block">
          <span className="text-[14px] font-semibold">Countdown length (minutes)</span>
          <input type="number" min={1} max={120} value={draft.countdownMinutes} onChange={(e) => setNum("countdownMinutes", e.target.value)} className={numInput} />
          <span className="mt-1 block text-[12px] text-[#5c5747]">Used when you press Start (here or on the projector).</span>
        </label>
        <label className="block">
          <span className="text-[14px] font-semibold">Jackpot goes to person number</span>
          <input type="number" min={1} max={10000} value={draft.jackpotPosition} onChange={(e) => setNum("jackpotPosition", e.target.value)} className={numInput} />
          <span className="mt-1 block text-[12px] text-[#5c5747]">The Nth phone to unwrap wins the 1-year jackpot.</span>
        </label>
        <label className="block">
          <span className="text-[14px] font-semibold">Expected guests</span>
          <input type="number" min={1} max={10000} value={draft.expectedGuests} onChange={(e) => setNum("expectedGuests", e.target.value)} className={numInput} />
          <span className="mt-1 block text-[12px] text-[#5c5747]">Spreads the bonus gifts evenly across the night.</span>
        </label>
      </fieldset>

      {/* Morus AI prizes */}
      <h3 className="mt-7 font-display text-[18px] font-bold text-evergreen">Morus AI prizes</h3>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        {draft.prizes.map((p, i) => {
          const inv = prizeInventory.find((r) => r.id === p.id);
          return (
            <fieldset key={p.id} className="rounded-2xl border-2 border-[#EFE7D6] p-4">
              <legend className="px-1 font-display text-[16px] font-bold text-evergreen">
                {PRIZE_TITLES[p.id]}
                {p.isJackpot && <span className="ml-2 rounded-full bg-gold px-2 py-0.5 align-middle text-[11px] font-semibold text-ink">Jackpot</span>}
              </legend>
              <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
                <label className="block">
                  <span className="text-[13px] font-semibold">Quantity</span>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={p.quantity}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        prizes: d.prizes.map((x, j) => (j === i ? { ...x, quantity: e.target.value === "" ? ("" as unknown as number) : Number(e.target.value) } : x)),
                      }))
                    }
                    className={numInput}
                  />
                  <span className="mt-1 block text-[12px] text-[#5c5747]">
                    {inv?.given ?? 0} given{p.id === "1m" ? " · also the fallback once others run out" : ""}
                  </span>
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {PRIZE_FIELDS.map((f) => (
                    <label key={f.key} className={`block ${f.key === "label" ? "sm:col-span-2" : ""}`}>
                      <span className="text-[13px] font-semibold">{f.label}</span>
                      <input
                        type="text"
                        value={p[f.key]}
                        maxLength={PRIZE_FIELD_LIMITS[f.key] + 20}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, prizes: d.prizes.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)) }))
                        }
                        className={input}
                      />
                      <span
                        className={`mt-1 flex justify-between text-[12px] ${p[f.key].length > PRIZE_FIELD_LIMITS[f.key] ? "font-semibold text-cranberry" : "text-[#5c5747]"}`}
                      >
                        <span>{f.hint}</span>
                        <span className="tabular-nums">
                          {p[f.key].length}/{PRIZE_FIELD_LIMITS[f.key]}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>

      {/* bonus quantities */}
      <h3 className="mt-7 font-display text-[18px] font-bold text-evergreen">Bonus gift quantities</h3>
      <p className="mt-1 text-[13px] text-[#5c5747]">Edit their wording in the Bonus offers section below.</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-3">
        {(Object.keys(draft.bonusQty) as BonusId[]).map((id) => {
          const inv = bonusInventory.find((r) => r.id === id);
          return (
            <label key={id} className="block">
              <span className="text-[14px] font-semibold">{offers.find((o) => o.id === id)?.short ?? id}</span>
              <input
                type="number"
                min={0}
                max={10000}
                value={draft.bonusQty[id]}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, bonusQty: { ...d.bonusQty, [id]: e.target.value === "" ? ("" as unknown as number) : Number(e.target.value) } }))
                }
                className={numInput}
              />
              <span className="mt-1 block text-[12px] text-[#5c5747]">{inv?.given ?? 0} given so far</span>
            </label>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || !dirty || textProblem || numProblem}
          className="h-12 rounded-2xl bg-evergreen px-6 text-[15px] font-semibold text-cream hover:bg-evergreen-deep disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save settings"}
        </button>
        {dirty && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setDraft(settings);
              setMsg(null);
            }}
            className="h-12 rounded-2xl border-2 border-[#E4DAC6] px-5 text-[15px] font-semibold hover:border-evergreen"
          >
            Undo changes
          </button>
        )}
        {!isDefault && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm("Put the timer, jackpot rule, quantities and prize wording back to the original settings?")) {
                send({ restoreDefault: true }, "Original settings restored.");
              }
            }}
            className="h-12 px-2 text-[14px] text-[#5c5747] underline underline-offset-4 hover:text-ink"
          >
            Restore defaults
          </button>
        )}
        {numProblem && <p className="text-[14px] font-medium text-cranberry">Use whole numbers (minutes, position and guests at least 1).</p>}
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`text-[14px] font-medium ${msg.ok ? "text-evergreen" : "text-cranberry"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </form>
  );
}
