import { cross, dot, length, normalize, scale, subtract } from '../coordinates/vec3';
import type { State } from './ephemeris';

/**
 * Writes the closed two-body (osculating) orbit through a state as xyz triples, km.
 * The first point is the current position, so a drawn line always meets its body.
 * Returns false for orbits that are not closed ellipses.
 */
export function writeOsculatingOrbit(
  out: Float64Array,
  { position, velocity }: State,
  gmKm3S2: number,
): boolean {
  const r = length(position);
  const a = 1 / (2 / r - dot(velocity, velocity) / gmKm3S2);
  if (!(a > 0)) return false;
  const h = cross(position, velocity);
  const eccentricity = subtract(scale(cross(velocity, h), 1 / gmKm3S2), scale(position, 1 / r));
  const e = length(eccentricity);
  const major = normalize(e > 1e-10 ? eccentricity : position);
  const minor = normalize(cross(h, major));
  const b = a * Math.sqrt(1 - e * e);
  const start = Math.atan2(dot(position, minor) / b, dot(position, major) / a + e);
  const count = out.length / 3;
  for (let i = 0; i < count; i++) {
    const anomaly = start + (2 * Math.PI * i) / count;
    const p = a * (Math.cos(anomaly) - e);
    const q = b * Math.sin(anomaly);
    out[i * 3] = p * major[0] + q * minor[0];
    out[i * 3 + 1] = p * major[1] + q * minor[1];
    out[i * 3 + 2] = p * major[2] + q * minor[2];
  }
  return true;
}
