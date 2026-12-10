"use client";
/**
 * /preview — every screen and state side by side, with static data, so the
 * visuals can be reviewed without playing through the flow. No API calls.
 */
import { useState } from "react";
import type { PublicConfig } from "@/lib/config";
import { BONUS_GIFTS, getBonus, getPrize, PRIZES } from "@/lib/prizes";
import { validateClaim } from "@/lib/validation";
import { ClaimFormView } from "./phone/ClaimFormView";
import { ClosedView } from "./phone/ClosedView";
import { ConfirmationView } from "./phone/ConfirmationView";
import { RevealView } from "./phone/RevealView";
import { UnwrapView, WaitingView } from "./phone/UnwrapView";
import { ProjectorView, type ProjectorViewProps } from "./projector/ProjectorView";
import { ScaledStage } from "./projector/ScaledStage";
import { SoundToggle } from "./ui";
import { LogoLabel } from "./Logo";
import { PlayIcon } from "./Icons";

function PhoneFrame({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <figure className="flex flex-col items-center">
      <div className="relative h-[844px] w-[390px] overflow-hidden rounded-[44px] border-[6px] border-[#0a1f17] bg-evergreen shadow-[0_30px_60px_-25px_rgba(0,0,0,0.7)]">
        <div className="flex h-full flex-col overflow-y-auto overflow-x-hidden [scrollbar-width:none]">{children}</div>
      </div>
      <figcaption className="mt-4 text-center">
        <span className="block text-[15px] font-semibold text-cream">{title}</span>
        {note && <span className="mt-0.5 block text-[13px] text-mist-dim">{note}</span>}
      </figcaption>
    </figure>
  );
}

function ProjectorFrame({ title, ...props }: { title: string } & ProjectorViewProps) {
  return (
    <figure className="flex flex-col items-center">
      <div className="overflow-hidden rounded-xl border-4 border-[#0a1f17] shadow-[0_30px_60px_-25px_rgba(0,0,0,0.7)]">
        <ScaledStage scale={0.42}>
          <ProjectorView {...props} staticMode />
        </ScaledStage>
      </div>
      <figcaption className="mt-3 text-[15px] font-semibold text-cream">{title}</figcaption>
    </figure>
  );
}

function UnwrapDemo({ jackpot = false }: { jackpot?: boolean }) {
  const [opening, setOpening] = useState(false);
  const [result, setResult] = useState<{ isJackpot: boolean } | null>(null);
  const [opened, setOpened] = useState(false);
  const play = () => {
    setOpened(false);
    setResult(null);
    setOpening(true);
    setTimeout(() => setResult({ isJackpot: jackpot }), 500);
  };
  if (opened) {
    return (
      <div className="relative flex flex-1 flex-col">
        <RevealView prize={getPrize(jackpot ? "jackpot" : "3m")} remainingMs={512_000} onClaim={() => setOpened(false)} />
        <button onClick={() => setOpened(false)} className="absolute left-3 top-3 z-10 rounded-full bg-black/40 px-3 py-2 text-[12px] text-cream">
          Back
        </button>
      </div>
    );
  }
  return (
    <div className="relative flex flex-1 flex-col">
      <UnwrapView
        remainingMs={524_000}
        opening={opening}
        result={result}
        onTap={play}
        onOpened={() => {
          setOpening(false);
          setOpened(true);
        }}
        corner={<SoundToggle on onToggle={() => {}} />}
      />
    </div>
  );
}

export function PreviewGallery({ config }: { config: PublicConfig }) {
  const corner = <SoundToggle on onToggle={() => {}} />;
  const badValues = { name: "J", email: "jordan@brokerage", company: "", phone: "780 555", consent: false };
  const okPrize = getPrize("3m");

  return (
    <div className="min-h-screen bg-[#071d15] px-6 py-10 text-cream">
      <header className="mx-auto mb-10 flex max-w-[1800px] flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow text-[12px] text-gold-light">Design review</p>
          <h1 className="mt-1 font-display text-[40px] font-bold">Christmas Gift Drop: every screen</h1>
          <p className="mt-1 text-mist">Static previews. Tap the gift in the “Unwrap” frames to play the animation.</p>
        </div>
        <LogoLabel height={36} />
      </header>

      <Section title="Phone">
        <PhoneFrame title="Waiting" note="Before the host presses Start">
          <WaitingView corner={corner} />
        </PhoneFrame>
        <PhoneFrame title="Unwrap" note="Tap the box or button to play">
          <UnwrapDemo />
        </PhoneFrame>
        <PhoneFrame title="Unwrap: jackpot" note="Tap to play the jackpot burst">
          <UnwrapDemo jackpot />
        </PhoneFrame>
        <PhoneFrame title="Unwrap: connection error">
          <UnwrapView remainingMs={480_000} opening={false} result={null} onTap={() => {}} onOpened={() => {}} error="The Wi-Fi elves dropped the connection. Please tap again." corner={corner} />
        </PhoneFrame>
        {PRIZES.map((p) => (
          <PhoneFrame key={p.id} title={`Reveal: ${p.headline}${p.isJackpot ? " (jackpot)" : ""}`} note={p.label}>
            <RevealView prize={p} remainingMs={p.isJackpot ? 45_000 : 412_000} onClaim={() => {}} corner={corner} />
          </PhoneFrame>
        ))}
        {BONUS_GIFTS.map((b, i) => (
          <PhoneFrame key={b.id} title={`Reveal + bonus: ${b.title}`} note={b.label}>
            <RevealView prize={getPrize(i === 0 ? "1m" : i === 1 ? "3m" : "6m")} bonus={b} remainingMs={355_000} onClaim={() => {}} corner={corner} />
          </PhoneFrame>
        ))}
        <PhoneFrame title="Claim form">
          <ClaimFormView prize={okPrize} onSubmit={async () => {}} />
        </PhoneFrame>
        <PhoneFrame title="Claim form: errors" note="Inline validation">
          <ClaimFormView prize={okPrize} initialValues={badValues} initialErrors={validateClaim(badValues)} onSubmit={async () => ({ fields: validateClaim(badValues) })} />
        </PhoneFrame>
        <PhoneFrame title="Confirmation">
          <ConfirmationView prize={okPrize} code="MORUS-3M-7F2K" bookingUrl={config.bookingUrl} contactEmail={config.contactEmail} corner={corner} />
        </PhoneFrame>
        <PhoneFrame title="Confirmation: with bonus gift">
          <ConfirmationView prize={okPrize} code="MORUS-3M-7F2K" bonus={getBonus("lawyer")} bonusCode="GIFT-LF-9QKD" bookingUrl={config.bookingUrl} contactEmail={config.contactEmail} corner={corner} />
        </PhoneFrame>
        <PhoneFrame title="Claim form: with bonus">
          <ClaimFormView prize={okPrize} bonus={getBonus("appraisal")} onSubmit={async () => {}} />
        </PhoneFrame>
        <PhoneFrame title="Confirmation: jackpot">
          <ConfirmationView prize={getPrize("jackpot")} code="MORUS-1Y-Q8ZD" bookingUrl={config.bookingUrl} contactEmail={config.contactEmail} corner={corner} />
        </PhoneFrame>
        <PhoneFrame title="Closed">
          <ClosedView bookingUrl={config.bookingUrl} contactEmail={config.contactEmail} corner={corner} />
        </PhoneFrame>
      </Section>

      <Section title="Projector (1920×1080, shown at 42%)">
        <ProjectorFrame title="Before start: Get ready…" status="waiting" remainingMs={null} count={0} qrUrl="https://example.com" />
        <ProjectorFrame title="Live" status="live" remainingMs={594_000} count={37} qrUrl="https://example.com" />
        <ProjectorFrame title="Last 60 seconds (pill pulses)" status="live" remainingMs={42_000} count={88} qrUrl="https://example.com" />
        <ProjectorFrame title="Last 10 seconds" status="live" remainingMs={7_000} count={104} qrUrl="https://example.com" />
        <ProjectorFrame title="Bonus gift unwrapped toast" status="live" remainingMs={311_000} count={52} qrUrl="https://example.com" showBonusToast bonusCount={4} />
        <ProjectorFrame title="Jackpot claimed banner" status="live" remainingMs={402_000} count={7} qrUrl="https://example.com" showJackpotBanner />
        <ProjectorFrame title="At zero: Gifts are wrapped up!" status="closed" remainingMs={0} count={112} qrUrl="https://example.com" showClosedOverlay />
        <ProjectorFrame title="Closed: thanks card" status="closed" remainingMs={0} count={112} qrUrl="https://example.com" />
      </Section>

      <p className="mx-auto mt-6 flex max-w-[1800px] items-center gap-2 text-[13px] text-mist-dim">
        <PlayIcon size={14} /> Leads dashboard: <a className="text-gold-pale underline" href="/admin">/admin</a> (host key required) · <a className="text-gold-pale underline" href="/preview/email?text=1">plain text</a>
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto mb-16 max-w-[1800px]">
      <h2 className="eyebrow mb-6 border-b border-evergreen-line/60 pb-3 text-[13px] text-gold-light">{title}</h2>
      <div className="flex flex-wrap gap-x-10 gap-y-12">{children}</div>
    </section>
  );
}
