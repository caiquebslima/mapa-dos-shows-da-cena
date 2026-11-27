import { timingSafeEqual } from "node:crypto";

/** Constant-time check that `given` equals the configured secret; false when the secret isn't set. */
export function secretMatches(given: string | null, expected: string | undefined): boolean {
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
