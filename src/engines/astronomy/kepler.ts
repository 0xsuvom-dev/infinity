/** Solves Kepler's equation M = E - e sin E for E. Radians, elliptical orbits only. */
export function solveKepler(meanAnomaly: number, eccentricity: number): number {
  if (!(eccentricity >= 0 && eccentricity < 1)) {
    throw new RangeError(`Eccentricity must be in [0, 1), got ${eccentricity}`);
  }
  const m = Math.atan2(Math.sin(meanAnomaly), Math.cos(meanAnomaly));
  // Starting at +/-pi for high eccentricity keeps Newton's method convergent.
  let e = eccentricity > 0.8 ? Math.PI * Math.sign(m || 1) : m + eccentricity * Math.sin(m);
  for (let i = 0; i < 50; i++) {
    const step = (e - eccentricity * Math.sin(e) - m) / (1 - eccentricity * Math.cos(e));
    e -= step;
    if (Math.abs(step) < 1e-14) break;
  }
  return e;
}
