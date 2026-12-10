/**
 * Reel motion: fast at first, then a long slow-down that settles exactly on
 * the last face, like a slot machine.
 */

/** Quintic ease-out: 0 → 1, flat at the end. */
export function easeOutQuint(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - c, 5);
}

/**
 * Index (fractional) of the face under the pointer at `elapsedMs`.
 * Reaches exactly `lastIndex` at `durationMs` and stays there.
 */
export function reelPosition(elapsedMs: number, durationMs: number, lastIndex: number): number {
  if (durationMs <= 0) return lastIndex;
  return easeOutQuint(elapsedMs / durationMs) * lastIndex;
}
