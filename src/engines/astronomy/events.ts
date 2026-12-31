import {
  add,
  cross,
  dot,
  length,
  normalize,
  scale,
  subtract,
  type Vec3,
} from '../coordinates/vec3';
import { centuriesSinceJ2000, jdTdbToUtcMs, SUPPORTED_RANGE_MS, utcMsToJdTdb } from '../time/time';
import { BODIES, type BodyId } from './bodies';
import type { Ephemeris } from './ephemeris';

/*
 * Events are computed from the ephemeris, not looked up. Longitudes are apparent:
 * light time and aberration are applied. Accuracy against published catalogues is
 * tested in tests/unit/events.test.ts and summarized in docs/DATA_SOURCES.md.
 */

const DEG = Math.PI / 180;
const LIGHT_KM_PER_S = 299_792.458;
const SECONDS_PER_DAY = 86_400;
const EARTH_EQUATORIAL_KM = 6378.137;
const SUN_KM = 695_700;
/** Moon radius in Earth radii: IAU value, and NASA's smaller one for total and annular limits. */
const K_PENUMBRA = 0.2725076;
const K_UMBRA = 0.272281;
/** Beyond this axis distance (Earth radii) a shadow cone's axis misses the flattened Earth. */
const CENTRAL_LIMIT = 0.9972;

export type EventKind =
  | 'solar-eclipse'
  | 'lunar-eclipse'
  | 'transit'
  | 'opposition'
  | 'conjunction'
  | 'season'
  | 'moon-phase';

export interface AstronomicalEvent {
  readonly id: string;
  readonly kind: EventKind;
  readonly title: string;
  readonly detail: string;
  readonly utcMs: number;
  /** Body to look at, and the body whose side the camera should be on. */
  readonly focus: BodyId;
  readonly viewFrom: BodyId;
}

export interface Eclipse {
  readonly jdTdb: number;
  /** T total, A annular, H hybrid, P partial, N penumbral. */
  readonly type: 'T' | 'A' | 'H' | 'P' | 'N';
  /** Least axis distance from Earth's (solar) or the Moon's (lunar) centre, Earth radii. */
  readonly gamma: number;
}

const wrap180 = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;
const longitude = (v: Vec3): number => Math.atan2(v[1], v[0]) / DEG;

/** Apparent direction from Earth's centre, with light time and annual aberration. */
function apparentDirection(eph: Ephemeris, id: BodyId, jd: number): Vec3 {
  const earth = eph.state('earth', jd);
  let target = subtract(eph.position(id, jd), earth.position);
  const lightDays = length(target) / LIGHT_KM_PER_S / SECONDS_PER_DAY;
  target = subtract(eph.position(id, jd - lightDays), earth.position);
  return normalize(add(normalize(target), scale(earth.velocity, 1 / LIGHT_KM_PER_S)));
}

/** Precession plus nutation in longitude since J2000, degrees. */
function equinoxShift(jd: number): number {
  const t = centuriesSinceJ2000(jd);
  const node = (125.04452 - 1934.136261 * t) * DEG;
  const sun = (280.4665 + 36_000.7698 * t) * DEG;
  const moon = (218.3165 + 481_267.8813 * t) * DEG;
  const precession = 5028.796195 * t + 1.1054348 * t * t;
  const nutation =
    -17.2 * Math.sin(node) -
    1.32 * Math.sin(2 * sun) -
    0.23 * Math.sin(2 * moon) +
    0.21 * Math.sin(2 * node);
  return (precession + nutation) / 3600;
}

/** Times when an angle (degrees) passes through zero in its direction of travel. */
function crossings(
  angle: (jd: number) => number,
  startJd: number,
  endJd: number,
  stepDays: number,
): number[] {
  const found: number[] = [];
  let previous = wrap180(angle(startJd));
  for (let a = startJd; a < endJd; a += stepDays) {
    const b = Math.min(a + stepDays, endJd);
    const next = wrap180(angle(b));
    // The size check rejects the wrap from +180 to -180.
    if (previous < 0 !== next < 0 && Math.abs(next - previous) < 180) {
      let low = a;
      let high = b;
      const lowNegative = previous < 0;
      while (high - low > 1e-6) {
        const middle = (low + high) / 2;
        if (wrap180(angle(middle)) < 0 === lowNegative) low = middle;
        else high = middle;
      }
      found.push((low + high) / 2);
    }
    previous = next;
  }
  return found;
}

function minimize(f: (jd: number) => number, center: number, halfWidth: number): number {
  let low = center - halfWidth;
  let high = center + halfWidth;
  while (high - low > 1e-6) {
    const a = low + (high - low) * 0.382;
    const b = low + (high - low) * 0.618;
    if (f(a) < f(b)) high = b;
    else low = a;
  }
  return (low + high) / 2;
}

const moonElongation = (eph: Ephemeris, jd: number): number =>
  longitude(eph.moonFromEarth(jd).position) - longitude(apparentDirection(eph, 'sun', jd));

export function moonPhaseTimes(
  eph: Ephemeris,
  startJd: number,
  endJd: number,
  elongationDeg: number,
): number[] {
  return crossings((jd) => moonElongation(eph, jd) - elongationDeg, startJd, endJd, 1);
}

export function seasonTimes(
  eph: Ephemeris,
  startJd: number,
  endJd: number,
  sunLongitudeDeg: number,
): number[] {
  return crossings(
    (jd) => longitude(apparentDirection(eph, 'sun', jd)) + equinoxShift(jd) - sunLongitudeDeg,
    startJd,
    endJd,
    10,
  );
}

/** Times when a planet's longitude differs from the Sun's by 0 or 180 degrees. */
export function alignmentTimes(
  eph: Ephemeris,
  id: BodyId,
  startJd: number,
  endJd: number,
  offsetDeg: 0 | 180,
): number[] {
  return crossings(
    (jd) =>
      longitude(apparentDirection(eph, id, jd)) -
      longitude(apparentDirection(eph, 'sun', jd)) -
      offsetDeg,
    startJd,
    endJd,
    4,
  );
}

/** Sun-to-Moon shadow axis relative to Earth, in km. */
function solarShadow(eph: Ephemeris, jd: number) {
  const moon = eph.moonFromEarth(jd).position;
  const earth = eph.state('earth', jd);
  const sun = scale(apparentDirection(eph, 'sun', jd), length(earth.position));
  const sunToMoon = subtract(moon, sun);
  const axis = normalize(sunToMoon);
  const along = dot(moon, axis);
  return { offset: subtract(moon, scale(axis, along)), along, sunMoonKm: length(sunToMoon) };
}

/** Solar eclipse at the new moon nearest `newMoonJd`, or null if the shadow misses Earth. */
export function solarEclipse(eph: Ephemeris, newMoonJd: number): Eclipse | null {
  const jdTdb = minimize((jd) => length(solarShadow(eph, jd).offset), newMoonJd, 0.25);
  const { offset, along, sunMoonKm } = solarShadow(eph, jdTdb);
  const gammaSize = length(offset) / EARTH_EQUATORIAL_KM;
  const gamma = Math.sign(offset[2]) * gammaSize;
  const moonToPlane = -along;
  const penumbraMoon = K_PENUMBRA * EARTH_EQUATORIAL_KM;
  const umbraMoon = K_UMBRA * EARTH_EQUATORIAL_KM;
  const penumbra =
    (penumbraMoon + (moonToPlane * (SUN_KM + penumbraMoon)) / sunMoonKm) / EARTH_EQUATORIAL_KM;
  /** Umbral radius at a depth towards the Moon; negative past the cone's tip (annular). */
  const umbraAt = (towardsMoonKm: number): number =>
    umbraMoon - ((moonToPlane - towardsMoonKm) * (SUN_KM - umbraMoon)) / sunMoonKm;

  if (gammaSize > CENTRAL_LIMIT + penumbra) return null;
  const atLimb = umbraAt(0);
  if (gammaSize > CENTRAL_LIMIT + Math.abs(atLimb) / EARTH_EQUATORIAL_KM) {
    return { jdTdb, type: 'P', gamma };
  }
  const surface = EARTH_EQUATORIAL_KM * Math.sqrt(Math.max(0, 1 - gammaSize ** 2));
  if (umbraAt(surface) <= 0) return { jdTdb, type: 'A', gamma };
  return { jdTdb, type: atLimb > 0 ? 'T' : 'H', gamma };
}

/** Lunar eclipse at the full moon nearest `fullMoonJd`, or null if the Moon misses the shadow. */
export function lunarEclipse(eph: Ephemeris, fullMoonJd: number): Eclipse | null {
  const offsetAt = (jd: number): Vec3 => {
    const moon = eph.moonFromEarth(jd).position;
    const axis = scale(apparentDirection(eph, 'sun', jd), -1);
    return subtract(moon, scale(axis, dot(moon, axis)));
  };
  const jdTdb = minimize((jd) => length(offsetAt(jd)), fullMoonJd, 0.25);
  const offset = offsetAt(jdTdb);
  const moonKm = length(eph.moonFromEarth(jdTdb).position);
  const sunKm = length(eph.position('earth', jdTdb));
  // Danjon's rule, as in NASA's catalogue: the atmosphere enlarges the shadow by 1% of parallax.
  const parallax = 1.01 * (EARTH_EQUATORIAL_KM / moonKm) + EARTH_EQUATORIAL_KM / sunKm;
  const sunAngle = SUN_KM / sunKm;
  const separation = length(offset) / moonKm;
  const moonAngle = (K_PENUMBRA * EARTH_EQUATORIAL_KM) / moonKm;
  const umbra = parallax - sunAngle;
  const gamma = (Math.sign(offset[2]) * length(offset)) / EARTH_EQUATORIAL_KM;
  if (separation > parallax + sunAngle + moonAngle) return null;
  if (separation > umbra + moonAngle) return { jdTdb, type: 'N', gamma };
  return { jdTdb, type: separation > umbra - moonAngle ? 'P' : 'T', gamma };
}

/** Mid-transit time if Mercury or Venus crosses the Sun near this inferior conjunction. */
export function transitTime(eph: Ephemeris, id: 'mercury' | 'venus', jd: number): number | null {
  const separation = (t: number): number =>
    length(cross(apparentDirection(eph, id, t), apparentDirection(eph, 'sun', t)));
  const middle = minimize(separation, jd, 1);
  return separation(middle) < SUN_KM / length(eph.position('earth', middle)) ? middle : null;
}

const SOLAR_TITLES = { T: 'Total', A: 'Annular', H: 'Hybrid', P: 'Partial', N: '' } as const;
const LUNAR_TITLES = { T: 'Total', P: 'Partial', N: 'Penumbral', A: '', H: '' } as const;
const SEASONS = ['March equinox', 'June solstice', 'September equinox', 'December solstice'];
const PHASES = ['New Moon', 'First quarter', 'Full Moon', 'Last quarter'];

/** All supported events in a UTC calendar year, in time order. */
export function eventsInYear(eph: Ephemeris, year: number): AstronomicalEvent[] {
  const startMs = Math.max(Date.UTC(year, 0, 1), SUPPORTED_RANGE_MS.min);
  const endMs = Math.min(Date.UTC(year + 1, 0, 1), SUPPORTED_RANGE_MS.max);
  if (startMs >= endMs) return [];
  // Search slightly wider so an eclipse near midnight on 31 December is not lost.
  const start = utcMsToJdTdb(startMs) - 1;
  const end = utcMsToJdTdb(endMs) + 1;
  const events: AstronomicalEvent[] = [];
  const push = (jd: number, event: Omit<AstronomicalEvent, 'id' | 'utcMs'>) => {
    const utcMs = jdTdbToUtcMs(jd);
    if (utcMs < startMs || utcMs >= endMs) return;
    events.push({ ...event, utcMs, id: `${event.title}-${Math.round(utcMs / 60_000)}` });
  };

  SEASONS.forEach((title, i) => {
    for (const jd of seasonTimes(eph, start, end, i * 90)) {
      push(jd, { kind: 'season', title, detail: '', focus: 'earth', viewFrom: 'sun' });
    }
  });

  PHASES.forEach((title, i) => {
    for (const jd of moonPhaseTimes(eph, start, end, i * 90)) {
      push(jd, { kind: 'moon-phase', title, detail: '', focus: 'moon', viewFrom: 'earth' });
      const solar = i === 0 ? solarEclipse(eph, jd) : null;
      if (solar) {
        push(solar.jdTdb, {
          kind: 'solar-eclipse',
          title: `${SOLAR_TITLES[solar.type]} solar eclipse`,
          detail:
            solar.type === 'P'
              ? 'Only the outer shadow touches Earth.'
              : `The shadow axis passes ${Math.round(Math.abs(solar.gamma) * EARTH_EQUATORIAL_KM).toLocaleString('en-US')} km ${solar.gamma > 0 ? 'north' : 'south'} of Earth's centre.`,
          focus: 'earth',
          viewFrom: 'sun',
        });
      }
      const lunar = i === 2 ? lunarEclipse(eph, jd) : null;
      if (lunar) {
        push(lunar.jdTdb, {
          kind: 'lunar-eclipse',
          title: `${LUNAR_TITLES[lunar.type]} lunar eclipse`,
          detail: 
            lunar.type === 'N'
              ? 'Subtle: only the outer shadow reaches the Moon.'
              : 'The red glow is drawn brighter than in reality.',
          focus: 'moon',
          viewFrom: 'earth',
        });
      }
    }
  });

  for (const id of ['mars', 'jupiter', 'saturn', 'uranus', 'neptune'] as const) {
    const { name } = BODIES[id];
    for (const jd of alignmentTimes(eph, id, start, end, 180)) {
      const au = length(subtract(eph.position(id, jd), eph.position('earth', jd))) / 149_597_870.7;
      push(jd, {
        kind: 'opposition',
        title: `${name} at opposition`,
        detail: `${au.toFixed(2)} AU from Earth, opposite the Sun in the sky.`,
        focus: id,
        viewFrom: 'sun',
      });
    }
    for (const jd of alignmentTimes(eph, id, start, end, 0)) {
      push(jd, {
        kind: 'conjunction',
        title: `${name} in solar conjunction`,
        detail: 'Hidden in the Sun’s glare from Earth.',
        focus: id,
        viewFrom: 'sun',
      });
    }
  }

  for (const id of ['mercury', 'venus'] as const) {
    const { name } = BODIES[id];
    for (const jd of alignmentTimes(eph, id, start, end, 0)) {
      const earth = eph.position('earth', jd);
      const inferior = length(subtract(eph.position(id, jd), earth)) < length(earth);
      push(jd, {
        kind: 'conjunction',
        title: `${name} at ${inferior ? 'inferior' : 'superior'} conjunction`,
        detail: inferior ? 'Between Earth and the Sun.' : 'On the far side of the Sun.',
        focus: id,
        viewFrom: 'sun',
      });
      const transit = inferior ? transitTime(eph, id, jd) : null;
      if (transit !== null) {
        push(transit, {
          kind: 'transit',
          title: `Transit of ${name}`,
          detail: `${name} crosses the face of the Sun. Shown through a telescope from nearer than Earth, where ${name} looks larger.`,
          focus: id,
          viewFrom: 'earth',
        });
      }
    }
  }

  return events.sort((a, b) => a.utcMs - b.utcMs);
}
