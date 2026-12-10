import type { SessionRecord } from "./store";
import type { SessionStatus } from "./types";

export function statusOf(s: SessionRecord, now = new Date()): SessionStatus {
  if (!s.endsAt) return "waiting";
  return now < s.endsAt ? "live" : "closed";
}
