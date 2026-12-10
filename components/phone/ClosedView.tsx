"use client";
import { GiftBox } from "../GiftBox";
import { CalendarIcon } from "../Icons";
import { LinkButton } from "../ui";
import { PhoneShell } from "./PhoneShell";

export function ClosedView({ bookingUrl, contactEmail, corner }: { bookingUrl: string; contactEmail: string; corner?: React.ReactNode }) {
  return (
    <PhoneShell corner={corner}>
      <div className="flex flex-1 flex-col items-center text-center">
        <div className="mt-8 opacity-90">
          <GiftBox size={150} phase="lifted" uid="closed" />
        </div>
        <h1 className="mt-4 font-display text-[32px] font-bold leading-[1.1] text-balance">The gifts have all been wrapped up</h1>
        <p className="mt-3 max-w-[320px] text-[16px] leading-relaxed text-mist">
          Thanks for celebrating with us tonight. You can still get a custom AI-ready website and your own Morus AI Agent working your leads 24/7.
        </p>
        <div className="mt-auto w-full pt-8">
          <LinkButton href={bookingUrl} target="_blank" rel="noopener noreferrer">
            <CalendarIcon size={20} /> Book a call with us
          </LinkButton>
          <p className="mt-3 text-[15px] text-mist">
            or email{" "}
            <a href={`mailto:${contactEmail}`} className="inline-flex min-h-12 items-center font-semibold text-gold-pale underline decoration-gold/60 underline-offset-4">
              {contactEmail}
            </a>
          </p>
          <p className="mt-4 font-display text-[18px] font-medium text-gold-light">Merry Christmas!</p>
        </div>
      </div>
    </PhoneShell>
  );
}
