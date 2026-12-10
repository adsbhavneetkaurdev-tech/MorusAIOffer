/**
 * Browser-side API client. Every network call the UI makes goes through here.
 * Shapes live in lib/types.ts; the server side lives in app/api/**.
 */
import type {
  ApiError,
  ClaimRequest,
  ClaimResponse,
  SessionResponse,
  UnwrapResponse,
} from "./types";

export class ApiRequestError extends Error {
  constructor(
    public status: number,
    public body: ApiError,
  ) {
    super(body.message);
  }
}

async function request<T>(url: string, init?: RequestInit, timeoutMs = 12000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: ctrl.signal,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new ApiRequestError(
        res.status,
        (data as ApiError) ?? { error: "server_error", message: "Something went wrong." },
      );
    }
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

const post = <T>(url: string, body: unknown) => request<T>(url, { method: "POST", body: JSON.stringify(body) });

export const api = {
  getSession: () => request<SessionResponse>("/api/session"),
  startSession: (hostKey: string, durationSeconds?: number, restart = false) =>
    post<SessionResponse>("/api/session/start", { hostKey, durationSeconds, restart }),
  resetSession: (hostKey: string) => post<SessionResponse>("/api/session/reset", { hostKey }),
  unwrap: (deviceId: string) => post<UnwrapResponse>("/api/unwrap", { deviceId }),
  claim: (body: ClaimRequest) => post<ClaimResponse>("/api/claim", body),
};

/** Retries transient failures (slow event Wi-Fi), never 4xx business errors. */
export async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      if (e instanceof ApiRequestError && e.status < 500) throw e;
      await new Promise((r) => setTimeout(r, 600 * (i + 1)));
    }
  }
  throw last;
}
