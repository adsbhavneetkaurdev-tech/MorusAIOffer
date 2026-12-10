/**
 * API CONTRACT — shared by the route handlers (app/api/**) and the browser
 * client (lib/api.ts). If you change a shape here, TypeScript will point at
 * every place that needs updating.
 */
import type { BonusId, OfferCopy, PrizeId } from "./prizes";
import type { PrizeInfo } from "./settings";

export type SessionStatus = "waiting" | "live" | "closed";

/** GET /api/session */
export interface SessionResponse {
  /** Changes on every reset. Phones use it to forget rehearsal results. */
  sessionId: string;
  status: SessionStatus;
  /** ISO timestamp when gifts close, or null before the host presses Start. */
  endsAt: string | null;
  /** Number of gifts UNWRAPPED so far (what the projector counter shows). */
  claimedCount: number;
  /** True once the jackpot has been unwrapped (projector banner). */
  jackpotUnwrapped: boolean;
  /** Bonus gifts unwrapped so far / available in total. */
  bonusCount: number;
  bonusTotal: number;
  /** Live wording of the bonus offers (editable in /admin). */
  offers: OfferCopy[];
  /** Live quantities + wording of the Morus AI prizes (editable in /admin). */
  prizes: PrizeInfo[];
  /** Countdown length used when the host presses Start (editable in /admin). */
  countdownSeconds: number;
  /** Changes when a new logo is uploaded in /admin (0 = built-in logo). */
  logoVersion: number;
  /**
   * "redis" = shared store (safe on Vercel). "memory" = one server's memory:
   * fine locally, NOT safe on Vercel (the host screen shows a warning).
   */
  storeKind: "memory" | "redis";
  /** Server clock (ms since epoch) so devices can correct for clock skew. */
  serverNow: number;
}

/** POST /api/session/start */
export interface StartRequest {
  durationSeconds?: number;
  hostKey: string;
}

/** POST /api/session/reset */
export interface ResetRequest {
  hostKey: string;
}

/** POST /api/unwrap */
export interface UnwrapRequest {
  deviceId: string;
}
export interface UnwrapResponse {
  sessionId: string;
  prizeId: PrizeId;
  prizeLabel: string;
  isJackpot: boolean;
  /** 1-based order in which this device unwrapped. */
  position: number;
  /** Extra offer on top of the Morus AI prize (null = none this time). */
  bonusId: BonusId | null;
  bonusLabel: string | null;
  /** Present when this device already submitted the claim form. */
  code?: string;
  bonusCode?: string;
}

/** POST /api/claim */
export interface ClaimRequest {
  deviceId: string;
  name: string;
  email: string;
  company: string;
  phone: string;
  consent: boolean;
}
export interface ClaimResponse {
  code: string;
  /** Only when the guest also won a bonus gift. */
  bonusCode?: string;
}

export type ClaimField = "name" | "email" | "company" | "phone" | "consent";

/** Every error response uses this shape, with an HTTP 4xx/5xx status. */
export interface ApiError {
  error:
    | "not_started"
    | "closed"
    | "invalid_request"
    | "validation"
    | "no_gift"
    | "unauthorized"
    | "not_configured"
    | "server_error";
  message: string;
  fields?: Partial<Record<ClaimField, string>>;
}
