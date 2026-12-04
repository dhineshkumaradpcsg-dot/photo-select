// Gallery codes: random digits, stored only as a salted hash (never the code itself).
import { createHash, randomInt } from "crypto";

export function randomCode(digits: 6 | 8 = 6) {
  return String(randomInt(10 ** (digits - 1), 10 ** digits));
}
export function hashCode(code: string) {
  return createHash("sha256").update(`${process.env.GALLERY_KEY_PEPPER ?? ""}:${code}`).digest("hex");
}
