"use client";
import { useId, useRef, useState } from "react";
import type { BonusGift, Prize } from "@/lib/prizes";
import type { ClaimField } from "@/lib/types";
import { CONSENT_TEXT, formatPhone, validateClaim, type ClaimValues } from "@/lib/validation";
import { LogoLabel } from "../Logo";
import { Snow } from "../Snow";
import { Button } from "../ui";

export type ClaimErrors = Partial<Record<ClaimField, string>>;

export interface ClaimFormViewProps {
  prize: Prize;
  bonus?: BonusGift | null;
  initialValues?: Partial<ClaimValues>;
  initialErrors?: ClaimErrors;
  initialFormError?: string | null;
  /** Resolve with field errors / a general message to show them; resolve void on success. */
  onSubmit: (values: ClaimValues) => Promise<{ fields?: ClaimErrors; message?: string } | void>;
}

const EMPTY: ClaimValues = { name: "", email: "", company: "", phone: "", consent: false };

export function ClaimFormView({ prize, bonus = null, initialValues, initialErrors, initialFormError, onSubmit }: ClaimFormViewProps) {
  const [values, setValues] = useState<ClaimValues>({ ...EMPTY, ...initialValues });
  const [errors, setErrors] = useState<ClaimErrors>(initialErrors ?? {});
  const [formError, setFormError] = useState<string | null>(initialFormError ?? null);
  const [submitted, setSubmitted] = useState(!!initialErrors);
  const [loading, setLoading] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const uid = useId();

  const update = <K extends keyof ClaimValues>(k: K, v: ClaimValues[K]) => {
    const next = { ...values, [k]: v };
    setValues(next);
    if (submitted) {
      const all = validateClaim(next);
      setErrors((e) => ({ ...e, [k]: all[k as ClaimField] }));
    }
  };

  const focusFirst = (errs: ClaimErrors) => {
    const order: ClaimField[] = ["name", "email", "company", "phone", "consent"];
    const first = order.find((f) => errs[f]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setSubmitted(true);
    setFormError(null);
    const errs = validateClaim(values);
    setErrors(errs);
    if (Object.keys(errs).length) {
      focusFirst(errs);
      return;
    }
    setLoading(true);
    try {
      const res = await onSubmit({ ...values, phone: formatPhone(values.phone) });
      if (res?.fields) {
        setErrors(res.fields);
        focusFirst(res.fields);
      }
      if (res?.message) setFormError(res.message);
    } finally {
      setLoading(false);
    }
  };

  const field = (
    name: Exclude<ClaimField, "consent">,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement>,
    hint?: string,
  ) => {
    const id = `${uid}-${name}`;
    const err = errors[name];
    const describedBy = [hint && `${id}-hint`, err && `${id}-err`].filter(Boolean).join(" ") || undefined;
    return (
      <div>
        <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold text-ink">
          {label}
        </label>
        <input
          id={id}
          name={name}
          value={values[name]}
          onChange={(e) => update(name, e.target.value)}
          aria-invalid={!!err || undefined}
          aria-describedby={describedBy}
          className={`block h-14 w-full rounded-2xl border-2 bg-white px-4 text-[17px] text-ink placeholder:text-[#8b8574] transition-colors focus:outline-none focus-visible:outline-none ${
            err ? "border-cranberry focus:border-cranberry" : "border-[#E4DAC6] focus:border-evergreen"
          }`}
          {...props}
        />
        {hint && !err && (
          <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-[#5c5747]">
            {hint}
          </p>
        )}
        {err && (
          <p id={`${id}-err`} className="mt-1.5 flex items-start gap-1.5 text-[14px] font-medium text-cranberry">
            <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-cranberry" />
            {err}
          </p>
        )}
      </div>
    );
  };

  const consentId = `${uid}-consent`;

  return (
    <div className="flex flex-1 flex-col bg-cream text-ink">
      <header className="relative isolate overflow-hidden bg-evergreen-glow px-6 pb-7 pt-[max(20px,env(safe-area-inset-top))] text-center text-cream">
        <Snow className="-z-10" maxFlakes={30} />
        <LogoLabel height={24} />
        <p className="eyebrow mt-5 text-[11px] text-gold-light">Almost yours</p>
        <h1 className="mt-2 font-display text-[30px] font-bold leading-[1.1] text-balance">Let&rsquo;s get your gift set up</h1>
        <div className="mt-4 flex flex-col items-center gap-2">
          <span className="inline-flex min-h-9 items-center rounded-full bg-gold px-4 py-1.5 text-[14px] font-semibold text-ink">
            {prize.short} · AI-ready Website + AI Agent
          </span>
          {bonus && (
            <span className="inline-flex min-h-9 items-center rounded-full border border-gold/70 bg-cranberry px-4 py-1.5 text-[14px] font-semibold text-cream">
              + Bonus: {bonus.title}
            </span>
          )}
        </div>
      </header>

      <form ref={formRef} onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5 px-6 pb-[max(28px,env(safe-area-inset-bottom))] pt-7">
        {field("name", "Full name", { type: "text", autoComplete: "name", autoCapitalize: "words", enterKeyHint: "next", placeholder: "Jordan Singh" })}
        {field("email", "Email", { type: "email", inputMode: "email", autoComplete: "email", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, enterKeyHint: "next", placeholder: "you@brokerage.ca" })}
        {field("company", "Brokerage / company", { type: "text", autoComplete: "organization", autoCapitalize: "words", enterKeyHint: "next", placeholder: "Your brokerage" })}
        {field(
          "phone",
          "Mobile number",
          {
            type: "tel",
            inputMode: "tel",
            autoComplete: "tel-national",
            enterKeyHint: "done",
            placeholder: "(780) 555-0123",
            onBlur: () => values.phone && setValues((v) => ({ ...v, phone: formatPhone(v.phone) })),
          },
          "Canadian mobile, e.g. (780) 555-0123",
        )}

        <div>
          <label
            htmlFor={consentId}
            className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-2xl border-2 bg-white p-4 ${errors.consent ? "border-cranberry" : "border-[#E4DAC6]"}`}
          >
            <input
              id={consentId}
              name="consent"
              type="checkbox"
              checked={values.consent}
              onChange={(e) => update("consent", e.target.checked)}
              aria-invalid={!!errors.consent || undefined}
              aria-describedby={errors.consent ? `${consentId}-err` : undefined}
              className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-evergreen"
            />
            <span className="text-[14px] leading-snug text-[#3a372b]">{CONSENT_TEXT}</span>
          </label>
          {errors.consent && (
            <p id={`${consentId}-err`} className="mt-1.5 flex items-start gap-1.5 text-[14px] font-medium text-cranberry">
              <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-cranberry" />
              {errors.consent}
            </p>
          )}
        </div>

        {formError && (
          <p role="alert" className="rounded-2xl bg-cranberry/10 px-4 py-3 text-[14px] font-medium text-cranberry-dark">
            {formError}
          </p>
        )}

        <div className="mt-auto pt-1">
          <Button type="submit" variant="cranberry" loading={loading}>
            Claim my gift
          </Button>
          <p className="mt-3 text-center text-[12px] leading-snug text-[#5c5747]">
            We only use your details to set up your gift.
          </p>
        </div>
      </form>
    </div>
  );
}
