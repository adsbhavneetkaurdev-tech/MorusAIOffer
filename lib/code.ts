import { randomInt } from "crypto";
import { BONUS_CODE_BRAND } from "./prizes";

/** Readable alphabet: no 0/O/1/I to avoid confusion when typed or read aloud. */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomSuffix(len = 4): string {
  let s = "";
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s;
}

/** MORUS-3M-7F2K */
export function generateGiftCode(prefix: string): string {
  return `MORUS-${prefix}-${randomSuffix()}`;
}

/** GIFT-LF-9QKD */
export function generateBonusCode(prefix: string): string {
  return `${BONUS_CODE_BRAND}-${prefix}-${randomSuffix()}`;
}
