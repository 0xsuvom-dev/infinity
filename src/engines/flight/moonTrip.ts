import { BODIES } from '../astronomy/bodies';
import type { Ephemeris } from '../astronomy/ephemeris';
import { cross, dot, length, normalize, scale, subtract, ZERO, type Vec3 } from '../coordinates/vec3';
import { utcMsToJdTdb } from '../time/time';
import { rotate, type Stars } from './flight';
import {
  bendSeconds, coast, moonPlane, MU_EARTH, MU_MOON, orbitAround, predict, skyFrom, type Motion, type Path, type SkyAt,
} from './transfer';

/*
 * A trip to the Moon: choose where and how hard to leave Earth orbit, coast, then brake by hand
 * into an orbit around the Moon. The path is calculated from real gravity. The ship is invented.
 */

/** The hour in which Artemis II left Earth orbit for the Moon. */
export const DEPARTURE_MS = Date.UTC(2026, 3, 2, 23, 54);

const { radiusKm: EARTH_KM } = BODIES.earth;
const { radiusKm: MOON_KM } = BODIES.moon;
const PARKING_KM = EARTH_KM + 185;

/** Limits of what the player sets. The angle runs along the Earth orbit, in degrees. */
export const PLAN_LIMITS = {
  angle: { min: 0, max: 90, step: 0.1 },
  burn: { min: 3.05, max: 3.25, step: 0.001 },
} as const;
/** Angle 0 of the plan, measured from the Moon's direction at departure. */
const FIRST_ANGLE_DEG = -175;
export interface Plan {
  readonly angle: number;
  /** Speed added when leaving Earth orbit, km/s. */
  readonly burn: number;
}
/** Close enough to see how it works, but a miss. */
export const FIRST_PLAN: Plan = { angle: 20, burn: 3.1 };

/** All the speed changes the fuel allows, km/s. */
export const FUEL_KM_S = 4.2;
const BRAKE_KM_S2 = 0.003;
/** Lower than this there are mountains. */
const SAFE_KM = 15;
/** An orbit that reaches higher is still too loose. */
export const LOOSE_KM = 20_000;
/** Within this distance the Moon matters more than Earth. */
export const MOON_REALM_KM = 60_000;
const PLAN_DAYS = 8;
const SECONDS_PER_DAY = 86_400;
const LOST_KM = 700_000;
/** Fuel left, km/s, for each star count. */
export const STAR_FUEL = { two: 0.5, three: 0.7 };

/** Part of the path's natural time scale that passes in one second of play. */
const PACE = 0.33;
const PACE_NEAR_MOON = 0.11;
const NEAR_MOON_KM = 16_000;
/** Simulated seconds per second of play while the engine runs. */
const BRAKING_RATE = 50;
/** Time to look around after leaving. */
const EASE_IN_SECONDS = 2;

export type TripLoss = 'moon' | 'earth' | 'missed' | 'away';
export type TripEvent = 'go' | 'gate' | 'won' | 'lost';

export interface MoonTrip {
  readonly skyAt: SkyAt;
  plan: Plan;
  phase: 'plan' | 'flying' | 'won' | 'lost';
  loss: TripLoss | undefined;
  motion: Motion;
  /** What lies ahead: the planned path, or the one after the last braking. */
  path: Path;
  /** Speed changes still possible, km/s. */
  fuel: number;
  brake: boolean;
  braking: boolean;
  /** True once the engine has been used near the Moon. */
  braked: boolean;
  /** Within the Moon's realm at some time. */
  arrived: boolean;
  /** Seconds of play since leaving. */
  played: number;
  events: TripEvent[];
}

/** Position and velocity just after the engine burn that leaves Earth orbit. */
export function departure({ angle, burn }: Plan, skyAt: SkyAt): Motion {
  const sky = skyAt(0);
  const plane = moonPlane(sky);
  const position = scale(
    rotate(normalize(sky.moon), plane, ((angle + FIRST_ANGLE_DEG) * Math.PI) / 180), PARKING_KM,
  );
  const speed = Math.sqrt(MU_EARTH / PARKING_KM) + burn;
  return { seconds: 0, position, velocity: scale(normalize(cross(plane, position)), speed) };
}

const planned = (plan: Plan, skyAt: SkyAt): Pick<MoonTrip, 'plan' | 'motion' | 'path'> => {
  const motion = departure(plan, skyAt);
  return { plan, motion, path: predict(motion, PLAN_DAYS * SECONDS_PER_DAY, skyAt) };
};

export function createTrip(ephemeris: Ephemeris, plan: Plan = FIRST_PLAN): MoonTrip {
  const skyAt = skyFrom(ephemeris, utcMsToJdTdb(DEPARTURE_MS));
  return {
    skyAt, ...planned(plan, skyAt), phase: 'plan', loss: undefined, fuel: FUEL_KM_S, brake: false, braking: false,
    braked: false, arrived: false, played: 0, events: [],
  };
}

export function changePlan(trip: MoonTrip, plan: Plan): void {
  if (trip.phase === 'plan') Object.assign(trip, planned(plan, trip.skyAt));
}

export function launch(trip: MoonTrip): void {
  if (trip.phase !== 'plan') return;
  trip.phase = 'flying';
  trip.fuel = FUEL_KM_S - trip.plan.burn;
  trip.events.push('go');
}

export type Forecast =
  | { readonly kind: 'hit' }
  | { readonly kind: 'pass'; readonly heightKm: number }
  | { readonly kind: 'miss'; readonly heightKm: number; readonly where: 'short' | 'ahead' | 'behind' };

const GOOD_PASS_KM = 6000;
/** What the plan leads to. */
export function forecast({ path, skyAt }: Pick<MoonTrip, 'path' | 'skyAt'>): Forecast {
  const { closest, end } = path;
  const heightKm = length(closest.fromMoon) - MOON_KM;
  if (end === 'moon' || heightKm < SAFE_KM) return { kind: 'hit' };
  if (heightKm < GOOD_PASS_KM) return { kind: 'pass', heightKm };
  const { moon, moonVelocity } = skyAt(closest.seconds);
  const highest = Math.max(...path.points.map((p) => length(p.position)));
  if (highest < length(moon) * 0.97) return { kind: 'miss', heightKm, where: 'short' };
  return { kind: 'miss', heightKm, where: dot(closest.fromMoon, moonVelocity) > 0 ? 'ahead' : 'behind' };
}

/** The orbit around the Moon if the engine stays off. Heights are above the ground, km. */
export function moonOrbit({ motion, skyAt }: Pick<MoonTrip, 'motion' | 'skyAt'>): { lowKm: number; highKm: number; seconds: number } {
  const { moon, moonVelocity } = skyAt(motion.seconds);
  const { low, high, seconds } = orbitAround(MU_MOON, subtract(motion.position, moon), subtract(motion.velocity, moonVelocity));
  return { lowKm: low - MOON_KM, highKm: high - MOON_KM, seconds };
}

export const moonDistance = ({ motion, skyAt }: Pick<MoonTrip, 'motion' | 'skyAt'>): number =>
  length(subtract(motion.position, skyAt(motion.seconds).moon));

/** Seconds until the ship is lowest over the Moon. Negative afterwards. */
export const secondsToLowest = ({ path, motion }: MoonTrip): number => path.closest.seconds - motion.seconds;

const lose = (trip: MoonTrip, loss: TripLoss): void => {
  Object.assign(trip, { phase: 'lost', loss, braking: false });
  trip.events.push('lost');
};

/** Simulated seconds per second of play. */
export function paceOf({ motion, skyAt, braking, played }: MoonTrip): number {
  if (braking) return BRAKING_RATE;
  const { moon } = skyAt(motion.seconds);
  const near = length(subtract(motion.position, moon)) < NEAR_MOON_KM;
  return bendSeconds(motion.position, moon) * (near ? PACE_NEAR_MOON : PACE) * Math.min(1, 0.05 + played / EASE_IN_SECONDS);
}

export function stepTrip(trip: MoonTrip, deltaSeconds: number): void {
  if (trip.phase !== 'flying' && trip.phase !== 'won') return;
  const { skyAt } = trip;
  trip.played += deltaSeconds;
  const wasBraking = trip.braking;
  trip.braking = trip.phase === 'flying' && trip.brake && trip.arrived && trip.fuel > 0;
  let thrust: Vec3 = ZERO;
  let duration = deltaSeconds * paceOf(trip);
  if (trip.braking) {
    duration = Math.min(duration, trip.fuel / BRAKE_KM_S2);
    const { moonVelocity } = skyAt(trip.motion.seconds);
    thrust = scale(normalize(subtract(trip.motion.velocity, moonVelocity)), -BRAKE_KM_S2);
    trip.fuel = Math.max(0, trip.fuel - BRAKE_KM_S2 * duration);
    if (trip.fuel < 1e-9) trip.fuel = 0;
    trip.braked = true;
  }
  const before = trip.motion;
  trip.motion = coast(before, duration, skyAt, thrust);
  if (trip.phase === 'won') {
    // Earth slowly bends high orbits. A trip that has been won must not crash behind its result.
    if (moonDistance(trip) < MOON_KM + SAFE_KM) trip.motion = before;
    return;
  }

  const { position } = trip.motion;
  const away = moonDistance(trip);
  if (away < MOON_KM + SAFE_KM) return lose(trip, 'moon');
  if (length(position) < EARTH_KM) return lose(trip, 'earth');
  if (!trip.arrived && away < MOON_REALM_KM) {
    trip.arrived = true;
    trip.events.push('gate');
  }
  if (trip.braking || (wasBraking && !trip.braking)) {
    const { seconds } = moonOrbit(trip);
    // One turn of a closed path, or enough of an open one to see where it goes.
    trip.path = predict(trip.motion, Math.min(seconds * 1.06, 2 * SECONDS_PER_DAY), skyAt);
  }
  if (wasBraking && !trip.braking && inOrbit(trip)) {
    trip.phase = 'won';
    trip.events.push('won');
    return;
  }
  if (trip.arrived && away > MOON_REALM_KM * 1.05) return lose(trip, 'missed');
  if (length(position) > LOST_KM || trip.motion.seconds > 2 * PLAN_DAYS * SECONDS_PER_DAY) lose(trip, 'away');
}

export type Advice = 'coasting' | 'ready' | 'brake' | 'late' | 'more' | 'release' | 'hit';
/** Seconds before the lowest point at which to start braking. */
const BRAKE_LEAD_SECONDS = 300;
/** What the pilot should do now. */
export function advice(trip: MoonTrip): Advice {
  if (!trip.arrived) return 'coasting';
  const { lowKm, highKm } = moonOrbit(trip);
  if (lowKm < SAFE_KM && secondsToLowest(trip) > 0) return 'hit';
  if (highKm < LOOSE_KM) return 'release';
  if (trip.braked) return 'more';
  const left = secondsToLowest(trip);
  return left > BRAKE_LEAD_SECONDS ? 'ready' : left > -BRAKE_LEAD_SECONDS ? 'brake' : 'late';
}

/** A path that stays above the ground and close to the Moon. */
export function inOrbit(trip: Pick<MoonTrip, 'motion' | 'skyAt'>): boolean {
  const { lowKm, highKm } = moonOrbit(trip);
  return lowKm > SAFE_KM && highKm < LOOSE_KM;
}

export const starsForFuel = (fuel: number): Stars =>
  fuel >= STAR_FUEL.three ? 3 : fuel >= STAR_FUEL.two ? 2 : 1;

/** Directions of the ship's nose and roof. */
export function shipAxes({ motion, skyAt, arrived }: MoonTrip): { forward: Vec3; up: Vec3 } {
  const { moon, moonVelocity } = skyAt(motion.seconds);
  // Near the Moon the ship flies backwards, with its engine ready to brake.
  const forward = arrived
    ? normalize(subtract(moonVelocity, motion.velocity))
    : normalize(motion.velocity);
  const outwards = arrived ? subtract(motion.position, moon) : motion.position;
  const side = normalize(cross(forward, outwards));
  return { forward, up: normalize(cross(side, forward)) };
}
