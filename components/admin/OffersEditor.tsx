"use client";
/**
 * Edit the wording of the Brar Mortgages / Goodwill Inspections bonus offers.
 * Saved to the database; phones and the projector pick it up on their next poll.
 */
import { useEffect, useState } from "react";
import type { InventoryRow } from "@/lib/admin";
import { BONUS_GIFTS, EDITABLE_OFFER_FIELDS, OFFER_FIELD_LIMITS, type EditableOfferField, type OfferCopy } from "@/lib/prizes";
import { SparkleIcon } from "../Icons";
import { SponsorLogo } from "../Logo";

const FIELDS: { key: EditableOfferField; label: string; hint: string; multiline?: boolean }[] = [
  { key: "short", label: "On the projector", hint: "Short name on the big screen" },
  { key: "title", label: "Phone headline", hint: "Big line on the guest's reveal card" },
  { key: "detail", label: "Phone details", hint: "One sentence under the headline", multiline: true },
  { key: "sponsor", label: "Sponsor line", hint: "Who provides it (phone + projector)" },
  { key: "label", label: "Name in leads & CSV", hint: "Full name used in this dashboard and the export" },
];

type Copy = Record<EditableOfferField, string>;
const pick = (o: OfferCopy): Copy => Object.fromEntries(EDITABLE_OFFER_FIELDS.map((f) => [f, o[f]])) as Copy;
const same = (a: Copy, b: Copy) => EDITABLE_OFFER_FIELDS.every((f) => a[f].trim() === b[f].trim());

export function OffersEditor({
  offers,
  defaults,
  inventory,
  hostKey,
  onSaved,
}: {
  offers: OfferCopy[];
  defaults: OfferCopy[];
  inventory: InventoryRow[];
  hostKey: string;
  onSaved: (offers: OfferCopy[]) => void;
}) {
  return (
    <section className="mt-6 rounded-3xl bg-white p-4 sm:p-6" aria-labelledby="offers-h">
      <h2 id="offers-h" className="font-display text-[22px] font-bold text-evergreen">
        Bonus offers: Brar Mortgages &amp; Goodwill Inspections
      </h2>
      <p className="mt-1 max-w-[760px] text-[14px] leading-relaxed text-[#5c5747]">
        Change the wording here at any time, even during the event. Phones and the projector update within about 15 seconds. Guests who
        already unwrapped see the new wording the next time their screen refreshes. Quantities and gift codes don&rsquo;t change.
      </p>
      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        {offers.map((o) => (
          <OfferCard
            key={o.id}
            offer={o}
            def={defaults.find((d) => d.id === o.id)!}
            inv={inventory.find((r) => r.id === o.id)}
            hostKey={hostKey}
            onSaved={onSaved}
          />
        ))}
      </div>
    </section>
  );
}

function OfferCard({
  offer,
  def,
  inv,
  hostKey,
  onSaved,
}: {
  offer: OfferCopy;
  def: OfferCopy;
  inv?: InventoryRow;
  hostKey: string;
  onSaved: (offers: OfferCopy[]) => void;
}) {
  const saved = pick(offer);
  const [draft, setDraft] = useState<Copy>(saved);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = !same(draft, saved);
  const isDefault = same(saved, pick(def));

  // Follow saved changes (e.g. edited in another tab) unless this card has unsaved edits.
  const savedKey = JSON.stringify(saved);
  useEffect(() => {
    if (!dirty) setDraft(JSON.parse(savedKey));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);

  const send = async (body: object, okText: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/offers", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-host-key": hostKey },
        body: JSON.stringify({ id: offer.id, ...body }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message || "Could not save. Try again.");
      onSaved(json.offers);
      const next = (json.offers as OfferCopy[]).find((x) => x.id === offer.id);
      if (next) setDraft(pick(next));
      setMsg({ ok: true, text: okText });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Could not save. Try again." });
    } finally {
      setBusy(false);
    }
  };

  const tooLong = EDITABLE_OFFER_FIELDS.some((f) => draft[f].length > OFFER_FIELD_LIMITS[f]);
  const empty = EDITABLE_OFFER_FIELDS.some((f) => !draft[f].trim());

  return (
    <form
      className="flex flex-col rounded-2xl border-2 border-[#EFE7D6] p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!dirty || tooLong || empty) return;
        send({ copy: draft }, "Saved. Screens update within about 15 seconds.");
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <SponsorLogo logo={BONUS_GIFTS.find((b) => b.id === offer.id)!.logo} height={30} className="mb-2 border border-[#EFE7D6]" />
          <p className="eyebrow text-[11px] text-[#7a5d1e]">{def.sponsor}</p>
          <p className="font-display text-[18px] font-bold text-evergreen">{def.short}</p>
        </div>
        {inv && (
          <span className="shrink-0 rounded-full bg-cream-deep px-3 py-1 text-[13px] font-semibold tabular-nums">
            {inv.given} / {inv.quantity} given
          </span>
        )}
      </div>

      {/* live preview */}
      <div className="mt-3 grid gap-2">
        <div className="rounded-xl border-2 border-gold/80 bg-cranberry px-3 py-2.5 text-cream" aria-label="Phone preview">
          <p className="eyebrow flex items-center gap-1 text-[10px] text-gold-pale">
            <SparkleIcon size={12} /> Plus a bonus gift · phone
          </p>
          <p className="mt-0.5 font-display text-[16px] font-bold leading-tight">{draft.title || "…"}</p>
          <p className="mt-0.5 text-[12px] leading-snug text-cream/90">{draft.detail || "…"}</p>
          <p className="mt-1 text-[11px] font-semibold text-gold-pale">{draft.sponsor || "…"}</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-evergreen px-3 py-2" aria-label="Projector preview">
          <span className="eyebrow text-[9px] text-mist-dim">Projector</span>
          <span className="rounded-lg border border-gold/70 bg-cranberry px-2.5 py-1 text-cream">
            <span className="block font-display text-[13px] font-bold leading-tight">{draft.short || "…"}</span>
            <span className="block text-[10px] font-semibold text-gold-pale">{draft.sponsor || "…"}</span>
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-3">
        {FIELDS.map((f) => {
          const id = `offer-${offer.id}-${f.key}`;
          const len = draft[f.key].length;
          const max = OFFER_FIELD_LIMITS[f.key];
          const common = {
            id,
            value: draft[f.key],
            maxLength: max + 20,
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft((d) => ({ ...d, [f.key]: e.target.value })),
            "aria-describedby": `${id}-hint`,
            "aria-invalid": len > max || !draft[f.key].trim() || undefined,
            className: `block w-full rounded-xl border-2 bg-white px-3 text-[15px] text-ink focus:outline-none ${
              len > max || !draft[f.key].trim() ? "border-cranberry" : "border-[#E4DAC6] focus:border-evergreen"
            }`,
          };
          return (
            <div key={f.key}>
              <label htmlFor={id} className="block text-[13px] font-semibold text-ink">
                {f.label}
              </label>
              {f.multiline ? (
                <textarea {...common} rows={2} className={`${common.className} mt-1 py-2 leading-snug`} />
              ) : (
                <input {...common} type="text" className={`${common.className} mt-1 h-11`} />
              )}
              <p id={`${id}-hint`} className={`mt-0.5 flex justify-between text-[12px] ${len > max ? "text-cranberry" : "text-[#5c5747]"}`}>
                <span>{f.hint}</span>
                <span className="tabular-nums">
                  {len}/{max}
                </span>
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={!dirty || busy || tooLong || empty}
          className="h-12 rounded-xl bg-evergreen px-5 text-[15px] font-semibold text-cream hover:bg-evergreen-deep disabled:opacity-40"
        >
          {busy ? "Saving…" : "Save wording"}
        </button>
        {dirty && (
          <button type="button" onClick={() => setDraft(saved)} className="h-12 rounded-xl px-3 text-[14px] font-medium text-[#5c5747] hover:underline">
            Undo changes
          </button>
        )}
        {!isDefault && !dirty && (
          <button
            type="button"
            disabled={busy}
            onClick={() => window.confirm("Go back to the original wording for this offer?") && send({ restoreDefault: true }, "Original wording restored.")}
            className="h-12 rounded-xl px-3 text-[14px] font-medium text-cranberry hover:underline"
          >
            Restore default
          </button>
        )}
      </div>
      {msg && (
        <p role="status" className={`mt-2 text-[13px] font-medium ${msg.ok ? "text-evergreen" : "text-cranberry"}`}>
          {msg.text}
        </p>
      )}
      {!isDefault && !msg && <p className="mt-2 text-[12px] text-[#7a5d1e]">Custom wording is live.</p>}
    </form>
  );
}
