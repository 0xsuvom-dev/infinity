import type { Vec3 } from '../coordinates/vec3';
import { centuriesSinceJ2000, J2000_JD } from '../time/time';
import { BODIES, type BodyId } from './bodies';

const DEG = Math.PI / 180;
/** Obliquity of the J2000 ecliptic frame used by SPICE and Horizons. */
const OBLIQUITY = (84_381.448 / 3600) * DEG;
const COS_OBLIQUITY = Math.cos(OBLIQUITY);
const SIN_OBLIQUITY = Math.sin(OBLIQUITY);

const toEcliptic = (x: number, y: number, z: number): Vec3 => [
  x,
  COS_OBLIQUITY * y + SIN_OBLIQUITY * z,
  -SIN_OBLIQUITY * y + COS_OBLIQUITY * z,
];

export interface Orientation {
  /** North pole, unit vector in ecliptic J2000. */
  readonly pole: Vec3;
  /** Where longitude 0 meets the equator, unit vector in ecliptic J2000. */
  readonly primeMeridian: Vec3;
}

/**
 * IAU orientation of a body. Terms below 0.001 degrees are omitted. Earth uses the same
 * simple model, which is within about 0.1 degrees of its true rotation.
 */
export function orientation(id: BodyId, jdTdb: number): Orientation {
  const t = centuriesSinceJ2000(jdTdb);
  const days = jdTdb - J2000_JD;
  const { poleRaDeg, poleDecDeg, primeMeridianDeg, nutation } = BODIES[id];
  let raDeg = (poleRaDeg[0] ?? 0) + (poleRaDeg[1] ?? 0) * t;
  let decDeg = (poleDecDeg[0] ?? 0) + (poleDecDeg[1] ?? 0) * t;
  const [w0 = 0, w1 = 0, w2 = 0] = primeMeridianDeg;
  let wDeg = w0 + (w1 + w2 * days) * days;
  for (const [raTerm = 0, decTerm = 0, wTerm = 0, angle = 0, rate = 0] of nutation) {
    const phase = (angle + rate * t) * DEG;
    raDeg += raTerm * Math.sin(phase);
    decDeg += decTerm * Math.cos(phase);
    wDeg += wTerm * Math.sin(phase);
  }
  const [sinRa, cosRa] = [Math.sin(raDeg * DEG), Math.cos(raDeg * DEG)];
  const [sinDec, cosDec] = [Math.sin(decDeg * DEG), Math.cos(decDeg * DEG)];
  const [sinW, cosW] = [Math.sin(wDeg * DEG), Math.cos(wDeg * DEG)];
  // W is measured along the body's equator from its ascending node on Earth's J2000 equator.
  return {
    pole: toEcliptic(cosDec * cosRa, cosDec * sinRa, sinDec),
    primeMeridian: toEcliptic(
      -cosW * sinRa - sinW * sinDec * cosRa,
      cosW * cosRa - sinW * sinDec * sinRa,
      sinW * cosDec,
    ),
  };
}
