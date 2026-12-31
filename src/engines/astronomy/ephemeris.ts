import { add, subtract, ZERO, type Vec3 } from '../coordinates/vec3';
import type { BodyId, BodyRecord } from './bodies';
import manifestJson from './data/manifest.json';

const SECONDS_PER_DAY = 86_400;

export type SeriesName = keyof typeof manifestJson.series;
export type Manifest = typeof manifestJson;
export const manifest: Manifest = manifestJson;

export interface State {
  /** km, heliocentric ecliptic J2000. */
  readonly position: Vec3;
  /** km/s, relative to the Sun. */
  readonly velocity: Vec3;
}

/**
 * Evaluates Chebyshev series refitted from JPL DE440 (tools/astronomy).
 * Series are barycentric; public results are heliocentric. Time is JD TDB.
 */
export class Ephemeris {
  constructor(private readonly units: Int32Array) {
    if (units.byteLength !== manifest.bytes) {
      throw new Error(`Ephemeris is ${units.byteLength} bytes; expected ${manifest.bytes}`);
    }
  }

  private series(name: SeriesName, jdTdb: number): State {
    const { offset, segmentDays, segments, coefficients: n, kmPerUnit } = manifest.series[name];
    const elapsed = jdTdb - manifest.startJd;
    const index = Math.floor(elapsed / segmentDays);
    if (!(index >= 0 && index < segments)) {
      throw new RangeError(`JD ${jdTdb} is outside the ephemeris`);
    }
    const tau = (2 * (elapsed - index * segmentDays)) / segmentDays - 1;
    const rate = (kmPerUnit * 2) / (segmentDays * SECONDS_PER_DAY);
    const position: [number, number, number] = [0, 0, 0];
    const velocity: [number, number, number] = [0, 0, 0];
    for (let axis = 0; axis < 3; axis++) {
      const first = offset + (index * 3 + axis) * n;
      // Forward recurrences for T_k and its derivative.
      let t0 = 1;
      let t1 = tau;
      let d0 = 0;
      let d1 = 1;
      let p = (this.units[first] ?? 0) + (this.units[first + 1] ?? 0) * tau;
      let v = this.units[first + 1] ?? 0;
      for (let k = 2; k < n; k++) {
        const c = this.units[first + k] ?? 0;
        const t2 = 2 * tau * t1 - t0;
        const d2 = 2 * t1 + 2 * tau * d1 - d0;
        p += c * t2;
        v += c * d2;
        t0 = t1;
        t1 = t2;
        d0 = d1;
        d1 = d2;
      }
      position[axis] = p * kmPerUnit;
      velocity[axis] = v * rate;
    }
    return { position, velocity };
  }

  moonFromEarth(jdTdb: number): State {
    return this.series('moonFromEarth', jdTdb);
  }

  private barycentric(id: BodyId, jdTdb: number): State {
    if (id !== 'earth' && id !== 'moon') return this.series(id, jdTdb);
    const center = this.series('earthMoonBarycenter', jdTdb);
    const moon = this.moonFromEarth(jdTdb);
    const share = id === 'earth' ? -MOON_MASS_FRACTION : 1 - MOON_MASS_FRACTION;
    const offset = (c: Vec3, m: Vec3): Vec3 => [
      c[0] + m[0] * share,
      c[1] + m[1] * share,
      c[2] + m[2] * share,
    ];
    return {
      position: offset(center.position, moon.position),
      velocity: offset(center.velocity, moon.velocity),
    };
  }

  state(id: BodyId, jdTdb: number): State {
    if (id === 'sun') return { position: ZERO, velocity: ZERO };
    const body = this.barycentric(id, jdTdb);
    const sun = this.series('sun', jdTdb);
    return {
      position: subtract(body.position, sun.position),
      velocity: subtract(body.velocity, sun.velocity),
    };
  }

  position(id: BodyId, jdTdb: number): Vec3 {
    return this.state(id, jdTdb).position;
  }

  allStates(jdTdb: number): BodyRecord<State> {
    const earth = this.state('earth', jdTdb);
    const moon = this.moonFromEarth(jdTdb);
    return {
      sun: { position: ZERO, velocity: ZERO },
      mercury: this.state('mercury', jdTdb),
      venus: this.state('venus', jdTdb),
      earth,
      moon: {
        position: add(earth.position, moon.position),
        velocity: add(earth.velocity, moon.velocity),
      },
      mars: this.state('mars', jdTdb),
      jupiter: this.state('jupiter', jdTdb),
      saturn: this.state('saturn', jdTdb),
      uranus: this.state('uranus', jdTdb),
      neptune: this.state('neptune', jdTdb),
    };
  }
}

/** GM(Moon) / (GM(Earth) + GM(Moon)), DE440. */
const MOON_MASS_FRACTION = 4902.80011845755 / (398_600.43550702266 + 4902.80011845755);

/** Downloads the ephemeris and verifies its checksum. */
export async function loadEphemeris(baseUrl: string): Promise<Ephemeris> {
  const response = await fetch(`${baseUrl}${manifest.file}`);
  if (!response.ok) throw new Error(`Ephemeris download failed (${response.status})`);
  const data = await response.arrayBuffer();
  // crypto.subtle exists only on HTTPS and localhost; the constructor always checks length.
  if (globalThis.crypto?.subtle) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
    const hex = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
    if (hex !== manifest.sha256) throw new Error('Ephemeris checksum does not match');
  }
  return new Ephemeris(new Int32Array(data));
}
