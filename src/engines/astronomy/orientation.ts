import { normalize, type Vec3 } from '../coordinates/vec3';
import { centuriesSinceJ2000 } from '../time/time';
import { BODIES, type BodyId } from './bodies';

const DEG = Math.PI / 180;
/** Obliquity of the J2000 ecliptic frame used by SPICE and Horizons. */
const OBLIQUITY = (84_381.448 / 3600) * DEG;

/** North pole as a unit vector in ecliptic J2000. Terms below 0.001 degrees are omitted. */
export function northPole(id: BodyId, jdTdb: number): Vec3 {
  const t = centuriesSinceJ2000(jdTdb);
  const { poleRaDeg, poleDecDeg, poleNutation } = BODIES[id];
  let raDeg = (poleRaDeg[0] ?? 0) + (poleRaDeg[1] ?? 0) * t;
  let decDeg = (poleDecDeg[0] ?? 0) + (poleDecDeg[1] ?? 0) * t;
  for (const [raAmplitude = 0, decAmplitude = 0, angle = 0, rate = 0] of poleNutation) {
    raDeg += raAmplitude * Math.sin((angle + rate * t) * DEG);
    decDeg += decAmplitude * Math.cos((angle + rate * t) * DEG);
  }
  const ra = raDeg * DEG;
  const dec = decDeg * DEG;
  const x = Math.cos(dec) * Math.cos(ra);
  const y = Math.cos(dec) * Math.sin(ra);
  const z = Math.sin(dec);
  const c = Math.cos(OBLIQUITY);
  const s = Math.sin(OBLIQUITY);
  return normalize([x, c * y + s * z, -s * y + c * z]);
}
