import { add, scale, ZERO, type Vec3 } from '../coordinates/vec3';
import { centuriesSinceJ2000 } from '../time/time';
import { BODIES, type BodyId } from './bodies';
import { solveKepler } from './kepler';

/*
 * Phase 0 approximate ephemeris.
 * Frame: heliocentric, ecliptic and equinox of J2000. Units: km. Time: TDB.
 * Phase 1 replaces this module with preprocessed JPL data (AST-001, AST-006).
 */

const DEG = Math.PI / 180;
const AU_KM = 149_597_870.7;
const EARTH_EQUATORIAL_RADIUS_KM = 6378.137;
/** General precession in ecliptic longitude, degrees per Julian century. */
const PRECESSION_DEG_PER_CENTURY = 1.396971;

const sinDeg = (deg: number): number => Math.sin(deg * DEG);
const cosDeg = (deg: number): number => Math.cos(deg * DEG);

/** Earth-Moon barycentre from JPL's approximate Keplerian elements, Table 1 (1800-2050). */
export function earthMoonBarycenter(jdTdb: number): Vec3 {
  const t = centuriesSinceJ2000(jdTdb);
  const a = (1.00000261 + 0.00000562 * t) * AU_KM;
  const e = 0.01671123 - 0.00004392 * t;
  const inclination = (-0.00001531 - 0.01294668 * t) * DEG;
  const meanLongitude = 100.46457166 + 35999.37244981 * t;
  // The ascending node is 0 for this body, so this is also the argument of perihelion.
  const perihelion = 102.93768193 + 0.32327364 * t;

  const eccentricAnomaly = solveKepler((meanLongitude - perihelion) * DEG, e);
  const xOrbit = a * (Math.cos(eccentricAnomaly) - e);
  const yOrbit = a * Math.sqrt(1 - e * e) * Math.sin(eccentricAnomaly);

  const cosW = cosDeg(perihelion);
  const sinW = sinDeg(perihelion);
  const x = cosW * xOrbit - sinW * yOrbit;
  const inPlane = sinW * xOrbit + cosW * yOrbit;
  return [x, inPlane * Math.cos(inclination), inPlane * Math.sin(inclination)];
}

/** Geocentric Moon from the Astronomical Almanac low-precision series (1950-2050). */
export function moonGeocentric(jdTdb: number): Vec3 {
  const t = centuriesSinceJ2000(jdTdb);
  const longitudeOfDate =
    218.32 +
    481267.881 * t +
    6.29 * sinDeg(135.0 + 477198.87 * t) -
    1.27 * sinDeg(259.3 - 413335.36 * t) +
    0.66 * sinDeg(235.7 + 890534.22 * t) +
    0.21 * sinDeg(269.9 + 954397.74 * t) -
    0.19 * sinDeg(357.5 + 35999.05 * t) -
    0.11 * sinDeg(186.5 + 966404.03 * t);
  const latitude =
    5.13 * sinDeg(93.3 + 483202.02 * t) +
    0.28 * sinDeg(228.2 + 960400.89 * t) -
    0.28 * sinDeg(318.3 + 6003.15 * t) -
    0.17 * sinDeg(217.6 - 407332.21 * t);
  const parallax =
    0.9508 +
    0.0518 * cosDeg(135.0 + 477198.87 * t) +
    0.0095 * cosDeg(259.3 - 413335.36 * t) +
    0.0078 * cosDeg(235.7 + 890534.22 * t) +
    0.0028 * cosDeg(269.9 + 954397.74 * t);

  const longitude = longitudeOfDate - PRECESSION_DEG_PER_CENTURY * t;
  const r = EARTH_EQUATORIAL_RADIUS_KM / sinDeg(parallax);
  return [
    r * cosDeg(latitude) * cosDeg(longitude),
    r * cosDeg(latitude) * sinDeg(longitude),
    r * sinDeg(latitude),
  ];
}

const MOON_MASS_FRACTION =
  BODIES.moon.gmKm3S2 / (BODIES.earth.gmKm3S2 + BODIES.moon.gmKm3S2);

export type BodyPositions = Readonly<Record<BodyId, Vec3>>;

export function bodyPositions(jdTdb: number): BodyPositions {
  const moonFromEarth = moonGeocentric(jdTdb);
  const earth = add(earthMoonBarycenter(jdTdb), scale(moonFromEarth, -MOON_MASS_FRACTION));
  return { sun: ZERO, earth, moon: add(earth, moonFromEarth) };
}
