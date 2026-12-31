import leapSeconds from './leapSeconds.json';

const MS_PER_DAY = 86_400_000;
const UNIX_EPOCH_JD = 2_440_587.5;
const TT_MINUS_TAI = 32.184;
export const J2000_JD = 2_451_545;
export const DAYS_PER_CENTURY = 36_525;

/** Dates offered to the player. The ephemeris file extends slightly past both ends. */
export const SUPPORTED_RANGE_MS = {
  min: Date.UTC(1950, 0, 1),
  max: Date.UTC(2050, 0, 1),
} as const;

/** Longest real frame the clock accepts, so a stalled tab cannot cause a jump. */
export const MAX_FRAME_SECONDS = 0.25;

const LEAP_TABLE = leapSeconds.taiMinusUtc.map(([date, offset]) => ({
  startMs: Date.parse(`${date}T00:00:00Z`),
  ttMinusUtc: Number(offset) + TT_MINUS_TAI,
}));

/**
 * Before leap seconds began in 1972, "UTC" here means UT1, using historical values of
 * TT - UT1 (seconds) that are good to about one second.
 */
const EARLY_DELTA_T: readonly (readonly [ms: number, seconds: number])[] = [
  [Date.UTC(1950, 0, 1), 29.15],
  [Date.UTC(1960, 0, 1), 33.15],
  [Date.UTC(1970, 0, 1), 40.18],
  [Date.UTC(1972, 0, 1), 42.184],
];

/** TT - UTC in seconds. TDB - TT, which stays under 2 ms, is ignored. */
export function ttMinusUtcSeconds(utcMs: number): number {
  const entry = LEAP_TABLE.findLast((row) => utcMs >= row.startMs);
  if (entry) return entry.ttMinusUtc;
  for (let i = 1; i < EARLY_DELTA_T.length; i++) {
    const [t0, d0] = EARLY_DELTA_T[i - 1] as readonly [number, number];
    const [t1, d1] = EARLY_DELTA_T[i] as readonly [number, number];
    if (utcMs < t1) return d0 + ((d1 - d0) * (Math.max(utcMs, t0) - t0)) / (t1 - t0);
  }
  return 42.184;
}

export function utcMsToJdTdb(utcMs: number): number {
  return (utcMs + ttMinusUtcSeconds(utcMs) * 1000) / MS_PER_DAY + UNIX_EPOCH_JD;
}

export function jdTdbToUtcMs(jdTdb: number): number {
  const ttMs = (jdTdb - UNIX_EPOCH_JD) * MS_PER_DAY;
  const estimate = ttMs - ttMinusUtcSeconds(ttMs) * 1000;
  return ttMs - ttMinusUtcSeconds(estimate) * 1000;
}

export function centuriesSinceJ2000(jdTdb: number): number {
  return (jdTdb - J2000_JD) / DAYS_PER_CENTURY;
}

export function clampToSupportedRange(utcMs: number): number {
  return Math.min(Math.max(utcMs, SUPPORTED_RANGE_MS.min), SUPPORTED_RANGE_MS.max);
}

/** Advances simulated UTC and reports whether the supported range stopped it. */
export function advanceTime(
  utcMs: number,
  realDeltaSeconds: number,
  rate: number,
): { utcMs: number; hitLimit: boolean } {
  const delta = Math.min(Math.max(realDeltaSeconds, 0), MAX_FRAME_SECONDS);
  const next = utcMs + delta * rate * 1000;
  const clamped = clampToSupportedRange(next);
  return { utcMs: clamped, hitLimit: clamped !== next };
}
