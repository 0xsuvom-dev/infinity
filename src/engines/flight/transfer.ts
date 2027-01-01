import type { Ephemeris } from '../astronomy/ephemeris';
import { BODIES } from '../astronomy/bodies';
import { add, cross, dot, length, normalize, scale, subtract, ZERO, type Vec3 } from '../coordinates/vec3';

/*
 * Motion of a ship between Earth and the Moon, without any help: only the gravity of Earth, the
 * Moon and the Sun as points. Positions are km from Earth's centre in ecliptic axes, and time is
 * seconds since departure.
 */

const SECONDS_PER_DAY = 86_400;
export const MU_EARTH = BODIES.earth.gmKm3S2;
export const MU_MOON = BODIES.moon.gmKm3S2;

export interface Sky {
  readonly moon: Vec3;
  readonly moonVelocity: Vec3;
  readonly sun: Vec3;
}
/** Where the Moon and the Sun are, seen from Earth. */
export type SkyAt = (seconds: number) => Sky;

export const skyFrom = (ephemeris: Ephemeris, departureJdTdb: number): SkyAt => (seconds) => {
  const jd = departureJdTdb + seconds / SECONDS_PER_DAY;
  const moon = ephemeris.moonFromEarth(jd);
  return { moon: moon.position, moonVelocity: moon.velocity, sun: scale(ephemeris.position('earth', jd), -1) };
};

export interface Motion {
  readonly seconds: number;
  readonly position: Vec3;
  readonly velocity: Vec3;
}

/** Pull of a body on the ship, less its pull on Earth, from where all is measured. */
const pull = (mu: number, body: Vec3, position: Vec3): Vec3 => {
  const toBody = subtract(body, position);
  return subtract(scale(toBody, mu / length(toBody) ** 3), scale(body, mu / length(body) ** 3));
};

function acceleration(position: Vec3, { moon, sun }: Sky): Vec3 {
  const earth = scale(position, -MU_EARTH / length(position) ** 3);
  return add(earth, add(pull(MU_MOON, moon, position), pull(BODIES.sun.gmKm3S2, sun, position)));
}

/** Seconds in which the path bends noticeably. Short close to a body, days in between. */
export const bendSeconds = (position: Vec3, moon: Vec3): number =>
  Math.min(
    Math.sqrt(length(position) ** 3 / MU_EARTH),
    Math.sqrt(length(subtract(position, moon)) ** 3 / MU_MOON),
  );

/** Part of `bendSeconds` per step. */
const STEP = 0.04;

/** One Runge-Kutta step of fourth order. `thrust` is km/s² and constant during the step. */
function step({ seconds, position, velocity }: Motion, h: number, skyAt: SkyAt, thrust: Vec3): Motion {
  const middle = skyAt(seconds + h / 2);
  const a1 = add(acceleration(position, skyAt(seconds)), thrust);
  const v2 = add(velocity, scale(a1, h / 2));
  const a2 = add(acceleration(add(position, scale(velocity, h / 2)), middle), thrust);
  const v3 = add(velocity, scale(a2, h / 2));
  const a3 = add(acceleration(add(position, scale(v2, h / 2)), middle), thrust);
  const v4 = add(velocity, scale(a3, h));
  const a4 = add(acceleration(add(position, scale(v3, h)), skyAt(seconds + h)), thrust);
  const sum = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) => add(add(a, d), scale(add(b, c), 2));
  return {
    seconds: seconds + h,
    position: add(position, scale(sum(velocity, v2, v3, v4), h / 6)),
    velocity: add(velocity, scale(sum(a1, a2, a3, a4), h / 6)),
  };
}

/** Moves on by exactly `duration` seconds, in as many steps as the bends need. */
export function coast(motion: Motion, duration: number, skyAt: SkyAt, thrust: Vec3 = ZERO): Motion {
  const end = motion.seconds + duration;
  let now = motion;
  while (now.seconds < end) {
    const h = STEP * bendSeconds(now.position, skyAt(now.seconds).moon);
    if (now.seconds + h * 1.001 >= end) return { ...step(now, end - now.seconds, skyAt, thrust), seconds: end };
    now = step(now, h, skyAt, thrust);
  }
  return now;
}

export interface PathPoint extends Motion {
  readonly fromMoon: Vec3;
}
export interface Path {
  readonly points: readonly PathPoint[];
  /** The point nearest to the Moon. */
  readonly closest: PathPoint;
  readonly end: 'earth' | 'moon' | 'time';
}

/** Follows the path ahead until it hits something or `duration` seconds have passed. */
export function predict(start: Motion, duration: number, skyAt: SkyAt): Path {
  const seen = (motion: Motion): PathPoint =>
    ({ ...motion, fromMoon: subtract(motion.position, skyAt(motion.seconds).moon) });
  let now = seen(start);
  let closest = now;
  const points = [now];
  const last = start.seconds + duration;
  while (now.seconds < last) {
    const h = Math.min(STEP * bendSeconds(now.position, subtract(now.position, now.fromMoon)), last - now.seconds);
    now = seen(step(now, Math.max(h, 1), skyAt, ZERO));
    points.push(now);
    if (length(now.fromMoon) < length(closest.fromMoon)) closest = now;
    if (length(now.fromMoon) < BODIES.moon.radiusKm) return { points, closest, end: 'moon' };
    if (length(now.position) < BODIES.earth.radiusKm) return { points, closest, end: 'earth' };
  }
  return { points, closest, end: 'time' };
}

/** Lowest and highest distance from the centre, km. The highest is infinite on an open path. */
export function orbitAround(mu: number, position: Vec3, velocity: Vec3): { low: number; high: number; seconds: number } {
  const distance = length(position);
  const energy = dot(velocity, velocity) / 2 - mu / distance;
  const momentum = length(cross(position, velocity));
  const shape = Math.sqrt(Math.max(0, 1 + (2 * energy * momentum ** 2) / mu ** 2));
  const low = momentum ** 2 / (mu * (1 + shape));
  if (energy >= 0) return { low, high: Infinity, seconds: Infinity };
  const half = -mu / (2 * energy);
  return { low, high: 2 * half - low, seconds: 2 * Math.PI * Math.sqrt(half ** 3 / mu) };
}

/** Unit vector at right angles to the Moon's path. */
export const moonPlane = ({ moon, moonVelocity }: Sky): Vec3 => normalize(cross(moon, moonVelocity));
