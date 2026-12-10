"use client";
import { m, useReducedMotion } from "framer-motion";
import type { BonusGift, Prize } from "@/lib/prizes";
import { CalendarIcon, CheckIcon, MailIcon } from "../Icons";
import { LogoLabel, SponsorLogo } from "../Logo";
import { LinkButton } from "../ui";
import { PhoneShell } from "./PhoneShell";

export function ConfirmationView({
  prize,
  code,
  bonus = null,
  bonusCode,
  bookingUrl,
  contactEmail,
  corner,
}: {
  prize: Prize;
  code: string;
  bonus?: BonusGift | null;
  bonusCode?: string;
  bookingUrl: string;
  contactEmail: string;
  corner?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const fade = (i: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 12 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: 0.1 + i * 0.1, duration: 0.45 },
  });

  return (
    <PhoneShell corner={corner} eyebrow={null}>
      <div className="flex flex-1 flex-col items-center pt-7 text-center">
        <m.div
          initial={{ scale: reduce ? 1 : 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 16 }}
          className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-gold text-ink shadow-[0_0_0_8px_rgba(212,168,75,0.18),0_12px_30px_-8px_rgba(212,168,75,0.6)]"
        >
          <CheckIcon size={36} strokeWidth={2.6} />
        </m.div>
        <m.h1 {...fade(1)} className="mt-6 font-display text-[30px] font-bold leading-[1.12] text-balance">
          Your gift is claimed!
        </m.h1>
        <m.p {...fade(2)} className="mt-3 max-w-[320px] text-[16px] leading-relaxed text-mist">
          {bonus && bonusCode
            ? "Take a screenshot of your gift codes. Our team has your details and will be in touch to set everything up."
            : "Take a screenshot of your gift code. Our team has your details and will be in touch to set it up."}
        </m.p>

        <m.div
          {...fade(3)}
          className="relative mt-6 w-full rounded-2xl border-2 border-dashed border-gold bg-cream px-5 py-5 text-ink shadow-[0_18px_40px_-20px_rgba(0,0,0,0.6)]"
        >
          {/* coupon notches */}
          <span aria-hidden="true" className="absolute -left-[11px] top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-evergreen" />
          <span aria-hidden="true" className="absolute -right-[11px] top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-evergreen" />
          <p className="eyebrow text-[11px] text-[#7a5d1e]">Your gift code</p>
          <p className="mt-1.5 select-all font-display text-[clamp(26px,8.6cqw,34px)] font-bold tracking-[0.04em] text-evergreen" aria-label={`Gift code ${code.split("").join(" ")}`}>
            {code}
          </p>
          <p className="mt-1 text-[14px] font-medium text-[#4a4636]">{prize.short} · AI-ready Website + AI Agent</p>
        </m.div>

        {bonus && bonusCode && (
          <m.div
            {...fade(3.5)}
            className="relative mt-4 w-full rounded-2xl border-2 border-dashed border-gold/80 bg-cranberry px-5 py-4 text-cream"
          >
            <span aria-hidden="true" className="absolute -left-[11px] top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-evergreen" />
            <span aria-hidden="true" className="absolute -right-[11px] top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-evergreen" />
            <div className="flex items-start justify-between gap-3">
              <p className="eyebrow pt-1 text-[11px] text-gold-pale">Bonus gift code</p>
              <SponsorLogo logo={bonus.logo} height={bonus.logo === "brar" ? 30 : 22} />
            </div>
            <p className="mt-1 select-all font-display text-[26px] font-bold tracking-[0.04em]">{bonusCode}</p>
            <p className="mt-0.5 text-[14px] font-medium text-cream/90">{bonus.title}</p>
            <p className="mt-0.5 text-[12px] text-gold-pale">{bonus.sponsor} · mention this code to redeem</p>
          </m.div>
        )}

        <m.div {...fade(4)} className="mt-7 w-full">
          <p className="text-[15px] text-mist">To redeem, book a quick setup call with us:</p>
          <LinkButton href={bookingUrl} target="_blank" rel="noopener noreferrer" className="mt-3">
            <CalendarIcon size={20} /> Book my setup call
          </LinkButton>
          <p className="mt-3 text-[15px] text-mist">
            or email{" "}
            <a href={`mailto:${contactEmail}`} className="inline-flex min-h-12 items-center gap-1 font-semibold text-gold-pale underline decoration-gold/60 underline-offset-4">
              <MailIcon size={16} />
              {contactEmail}
            </a>
          </p>
        </m.div>

        <footer className="mt-auto flex flex-wrap items-center justify-center gap-2 pt-6 text-[13px] text-mist-dim">
          <span>Merry Christmas from Brar Mortgages and</span>
          <LogoLabel height={18} />
        </footer>
      </div>
    </PhoneShell>
  );
}
