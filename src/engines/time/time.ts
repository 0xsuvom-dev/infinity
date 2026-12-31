const MS_PER_DAY = 86_400_000;
const UNIX_EPOCH_JD = 2_440_587.5;
export const J2000_JD = 2_451_545;
const DAYS_PER_CENTURY = 36_525;

/**
 * TT - UTC in seconds: 37 leap seconds + 32.184 s. Exact from 2017-01-01 until the
 * next leap second; before 2017 it is too large by up to about 40 s.
 * TDB - TT (under 2 ms) is ignored.
 */
export const TT_MINUS_UTC_SECONDS = 69.184;

/** Dates covered by both approximate models (see docs/DATA_SOURCES.md). */
export const SUPPORTED_RANGE_MS = {
  min: Date.UTC(1950, 0, 1),
  max: Date.UTC(2050, 0, 1),
} as const;

/** Longest real frame the clock accepts, so a stalled tab cannot cause a jump. */
export const MAX_FRAME_SECONDS = 0.25;

export function utcMsToJdTdb(utcMs: number): number {
  return (utcMs + TT_MINUS_UTC_SECONDS * 1000) / MS_PER_DAY + UNIX_EPOCH_JD;
}

export function centuriesSinceJ2000(jdTdb: number): number {
  return (jdTdb - J2000_JD) / DAYS_PER_CENTURY;
}

/** Advances simulated UTC and reports whether the supported range stopped it. */
export function advanceTime(
  utcMs: number,
  realDeltaSeconds: number,
  rate: number,
): { utcMs: number; hitLimit: boolean } {
  const delta = Math.min(Math.max(realDeltaSeconds, 0), MAX_FRAME_SECONDS);
  const next = utcMs + delta * rate * 1000;
  const clamped = Math.min(Math.max(next, SUPPORTED_RANGE_MS.min), SUPPORTED_RANGE_MS.max);
  return { utcMs: clamped, hitLimit: clamped !== next };
}
