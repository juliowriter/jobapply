import crypto from "crypto";

export const VERIFICATION_CODE_TTL_MS = 30 * 60 * 1000;
/** Wrong guesses allowed per code before it is invalidated */
export const MAX_VERIFICATION_ATTEMPTS = 5;

/** Cryptographically random 6-digit code (100000-999999). */
export function generateVerificationCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/** Constant-time comparison of two short codes. */
export function codesMatch(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}
