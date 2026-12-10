import { NextResponse } from "next/server";
import type { ApiError } from "./types";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export function ok<T>(body: T, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export function fail(status: number, error: ApiError["error"], message: string, extra?: Partial<ApiError>) {
  return NextResponse.json<ApiError>({ error, message, ...extra }, { status, headers: NO_STORE });
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
