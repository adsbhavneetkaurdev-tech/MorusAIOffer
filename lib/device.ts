/** Device identity + local result cache (one gift per person/device). */
import type { BonusId, PrizeId } from "./prizes";

const DEVICE_KEY = "giftdrop:deviceId";
const RESULT_KEY = "giftdrop:result";
const SOUND_KEY = "giftdrop:sound";

function safeGet(k: string) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function safeSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode: fine, server still dedupes for this page load */
  }
}

let memoryId: string | null = null;

export function getDeviceId(): string {
  const existing = safeGet(DEVICE_KEY);
  if (existing) return existing;
  if (memoryId) return memoryId;
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  memoryId = id;
  safeSet(DEVICE_KEY, id);
  return id;
}

export interface CachedResult {
  sessionId: string;
  prizeId: PrizeId;
  isJackpot: boolean;
  position: number;
  bonusId?: BonusId | null;
  code?: string;
  bonusCode?: string;
}

export function loadResult(): CachedResult | null {
  const raw = safeGet(RESULT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CachedResult;
  } catch {
    return null;
  }
}

export function saveResult(r: CachedResult) {
  safeSet(RESULT_KEY, JSON.stringify(r));
}

export function clearResult() {
  try {
    localStorage.removeItem(RESULT_KEY);
  } catch {}
}

export function loadSoundPref(): boolean {
  return safeGet(SOUND_KEY) !== "off";
}
export function saveSoundPref(on: boolean) {
  safeSet(SOUND_KEY, on ? "on" : "off");
}
