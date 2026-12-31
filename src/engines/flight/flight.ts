import { BODIES, BODY_IDS, type BodyId, type BodyRecord } from '../astronomy/bodies';
import type { State } from '../astronomy/ephemeris';
import {
  add, cross, dot, length, normalize, scale, subtract, ZERO, type Vec3,
} from '../coordinates/vec3';
import rings from '../rendering/data/saturnRings.json';
import { STOCK, type Performance } from './upgrades';

/*
 * Piloted flight. Gravity, distances and sizes are real. The ship is invented: its engine is far
 * stronger than any that exists, and its computer turns the direction of flight towards the nose.
 * Time runs faster than reality, by a factor that the interface shows.
 *
 * Positions are km from the centre of the mission's body, in ecliptic axes.
 */

export interface Gate {
  readonly position: Vec3;
  /** Direction of travel through the gate, unit vector. */
  readonly normal: Vec3;
  readonly radiusKm: number;
}

/** A solid piece of rock that does not move. */
export interface Rock {
  readonly position: Vec3;
  readonly radiusKm: number;
}

export interface Course {
  readonly start: Vec3;
  readonly heading: Vec3;
  readonly gates: readonly Gate[];
  readonly rocks: readonly Rock[];
}

export interface FlightSpec {
  readonly id: string;
  readonly body: BodyId;
  readonly startMs: number;
  /** Simulated seconds per second of play. */
  readonly timeScale: number;
  /** Speeds in km/s and engine acceleration in km/s². */
  readonly cruise: number;
  readonly boost: number;
  readonly acceleration: number;
  /** Seconds of play. Finishing later than `limit` is a failure. */
  readonly limit: number;
  readonly silver: number;
  readonly gold: number;
  /** What the ship keeps below it: the planet, or the plane of its equator. */
  readonly level: 'planet' | 'equator';
  /** Radiation that drains the shield near the planet. */
  readonly radiation?: { readonly withinRadii: number; readonly drainPerSecond: number };
  /** The deadline is a solar storm, and the last gate lies in the planet's shadow. */
  readonly storm?: boolean;
}

export interface Controls {
  /** -1 to 1. Positive turns right. */
  yaw: number;
  /** -1 to 1. Positive raises the nose. */
  pitch: number;
  boost: boolean;
  brake: boolean;
}

export type Phase = 'countdown' | 'flying' | 'won' | 'lost';
export type Loss = 'crash' | 'rock' | 'rings' | 'radiation' | 'time' | 'storm' | 'away';
export type FlightEvent = 'count' | 'go' | 'gate' | 'near' | 'hit' | 'won' | 'lost';

export interface Flight {
  readonly spec: FlightSpec;
  readonly ship: Performance;
  readonly gates: readonly Gate[];
  readonly rocks: readonly Rock[];
  /** Rocks that already gave energy for a near miss, or already hit the ship. */
  readonly passed: Set<Rock>;
  nearMisses: number;
  /** Hits that the armour can still take. */
  armour: number;
  readonly pole: Vec3;
  phase: Phase;
  loss: Loss | undefined;
  /** Seconds before the start. */
  countdown: number;
  elapsed: number;
  nextGate: number;
  /** `elapsed` at each gate passed. */
  readonly gateTimes: number[];
  position: Vec3;
  velocity: Vec3;
  /** Unit vectors of the ship's nose and roof. */
  forward: Vec3;
  up: Vec3;
  yawRate: number;
  pitchRate: number;
  boosting: boolean;
  /** Boost energy and shield, 0 to 1. */
  energy: number;
  shield: number;
  /** Time not yet simulated, because steps have a fixed length. */
  remainder: number;
  /** What happened since the interface last looked. */
  events: FlightEvent[];
}

export const NO_CONTROLS: Readonly<Controls> = { yaw: 0, pitch: 0, boost: false, brake: false };

const STEP_SECONDS = 1 / 120;
const COUNTDOWN_SECONDS = 3;
/** Radians per second of play. */
const TURN_RATE = { yaw: 1.25, pitch: 1.05 };
const TURN_RESPONSE = 7;
const LEVEL_RATE = 1.4;
/** Seconds of play the computer takes to line up the direction of flight with the nose. */
const ALIGN_SECONDS = 0.22;
/** Speed won from gravity fades slowly, so diving close to a planet pays. */
const COAST_SECONDS = 5;
const BRAKE_FRACTION = 0.45;
const BOOST_SECONDS = 4;
const RECHARGE_SECONDS = 9;
const GATE_ENERGY = 0.3;
const NEAR_ENERGY = 0.2;
/** A miss within this many radii of a rock's centre is a near one. */
const NEAR_RADII = 2.1;
/** How much wider a gap's gate is for a ship whose armour took the ice beside it. */
const ARMOURED_GATE = 5;
/** Light passing through the rings, 0 to 255, below which they destroy a ship. */
const SAFE_TRANSMISSION = 150;
const LOST_RADII = 14;

/** Rotates `v` around the unit vector `axis`. */
export function rotate(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return add(
    add(scale(v, cos), scale(cross(axis, v), sin)),
    scale(axis, dot(axis, v) * (1 - cos)),
  );
}

/** The part of `v` at right angles to the unit vector `axis`. */
export const reject = (v: Vec3, axis: Vec3): Vec3 => subtract(v, scale(axis, dot(v, axis)));

const clamp = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), max);

/** 0 where the rings block all light, 255 where there is nothing. */
export function ringTransmission(radiusKm: number): number {
  const { innerKm, outerKm, transmission } = rings;
  const index = Math.round(((radiusKm - innerKm) / (outerKm - innerKm)) * (transmission.length - 1));
  return transmission[index] ?? 255;
}

/** Height above the body's real, flattened shape, in units of its local radius. */
export function heightRatio(body: BodyId, position: Vec3, pole: Vec3): number {
  const { radiusKm, polarRatio } = BODIES[body];
  const equatorial = radiusKm / Math.cbrt(polarRatio);
  const z = dot(position, pole);
  const across = length(reject(position, pole));
  return Math.hypot(across / equatorial, z / (equatorial * polarRatio)) - 1;
}

/** Acceleration by every body, for a ship that moves with the central one, km/s². */
export function gravity(body: BodyId, position: Vec3, states: BodyRecord<State>): Vec3 {
  let total: Vec3 = ZERO;
  const center = states[body].position;
  for (const id of BODY_IDS) {
    const toBody = subtract(subtract(states[id].position, center), position);
    total = add(total, scale(toBody, BODIES[id].gmKm3S2 / length(toBody) ** 3));
    if (id === body) continue;
    // The central body falls towards the others too.
    const fromCenter = subtract(states[id].position, center);
    total = subtract(total, scale(fromCenter, BODIES[id].gmKm3S2 / length(fromCenter) ** 3));
  }
  return total;
}

export function createFlight(
  spec: FlightSpec, course: Course, pole: Vec3, ship: Performance = STOCK,
): Flight {
  const forward = normalize(course.heading);
  const reference = spec.level === 'planet' ? course.start : pole;
  const side = cross(forward, reference);
  const up =
    length(side) > 1e-3 * length(reference)
      ? normalize(reject(reference, forward))
      : normalize(reject(pole, forward));
  return {
    spec,
    ship,
    gates: course.gates,
    rocks: course.rocks,
    passed: new Set(),
    nearMisses: 0,
    armour: ship.hits,
    pole,
    phase: 'countdown',
    loss: undefined,
    countdown: COUNTDOWN_SECONDS,
    elapsed: 0,
    nextGate: 0,
    gateTimes: [],
    position: course.start,
    velocity: scale(forward, spec.cruise * ship.speed),
    forward,
    up,
    yawRate: 0,
    pitchRate: 0,
    boosting: false,
    energy: 1,
    shield: 1,
    remainder: 0,
    events: ['count'],
  };
}

/** Armour takes the hit if any is left. */
function hit(flight: Flight, loss: Loss): void {
  if (flight.armour === 0) return lose(flight, loss);
  flight.armour -= 1;
  flight.events.push('hit');
}

const lose = (flight: Flight, loss: Loss): void => {
  flight.phase = 'lost';
  flight.loss = loss;
  flight.events.push('lost');
};

function turn(flight: Flight, controls: Controls, dt: number): void {
  const blend = 1 - Math.exp(-TURN_RESPONSE * dt);
  // Mostly the path follows the nose faster. A nose that swings much faster is hard to hold still.
  const turning = 1 + (flight.ship.turning - 1) * 0.3;
  flight.yawRate += (clamp(controls.yaw, -1, 1) * TURN_RATE.yaw * turning - flight.yawRate) * blend;
  flight.pitchRate += (clamp(controls.pitch, -1, 1) * TURN_RATE.pitch * turning - flight.pitchRate) * blend;
  const forward = rotate(flight.forward, flight.up, -flight.yawRate * dt);
  const right = normalize(cross(forward, flight.up));
  flight.forward = normalize(rotate(forward, right, flight.pitchRate * dt));
  let up = normalize(cross(right, flight.forward));

  // Roll slowly until the planet, or the plane of its rings, is below.
  const goal = reject(
    flight.spec.level === 'planet' ? normalize(flight.position) : flight.pole,
    flight.forward,
  );
  const sine = dot(cross(up, goal), flight.forward);
  const roll = Math.atan2(sine, dot(up, goal));
  // Flying straight at the planet gives no clear "up", so nothing rolls there.
  up = rotate(up, flight.forward, clamp(roll, -1, 1) * length(goal) * LEVEL_RATE * dt);
  flight.up = normalize(reject(up, flight.forward));
}

function push(flight: Flight, controls: Controls, states: BodyRecord<State>, dt: number): void {
  const { spec, ship } = flight;
  const cruise = spec.cruise * ship.speed;
  const alignSeconds = ALIGN_SECONDS / ship.turning;
  const strength = spec.acceleration * ship.speed * ship.turning;
  const seconds = dt * spec.timeScale;
  flight.boosting = controls.boost && flight.energy > 0;
  flight.energy = clamp(
    flight.energy + (flight.boosting ? -dt / (BOOST_SECONDS * ship.boostTime) : (dt * ship.recharge) / RECHARGE_SECONDS),
    0,
    1,
  );
  const along = dot(flight.velocity, flight.forward);
  const sideways = reject(flight.velocity, flight.forward);
  const braking = controls.brake && !flight.boosting;
  const target = flight.boosting ? spec.boost * ship.speed : braking ? cruise * BRAKE_FRACTION : cruise;
  const alongRate =
    along < target || braking
      ? clamp((target - along) / (alignSeconds * spec.timeScale), -strength, strength)
      : (target - along) / (COAST_SECONDS * spec.timeScale);
  const sideSpeed = length(sideways);
  const sideRate = Math.min(sideSpeed / (alignSeconds * spec.timeScale), strength);
  const engine = add(
    scale(flight.forward, alongRate),
    sideSpeed > 0 ? scale(sideways, -sideRate / sideSpeed) : ZERO,
  );
  const acceleration = add(engine, gravity(spec.body, flight.position, states));
  flight.velocity = add(flight.velocity, scale(acceleration, seconds));
  flight.position = add(flight.position, scale(flight.velocity, seconds));
}

/** Where the path from `from` to `to` crosses a plane, if it does. */
function crossing(from: Vec3, to: Vec3, point: Vec3, normal: Vec3): Vec3 | undefined {
  const before = dot(subtract(from, point), normal);
  const after = dot(subtract(to, point), normal);
  if (before === after || before * after > 0) return undefined;
  return add(from, scale(subtract(to, from), before / (before - after)));
}

/** True inside the full shadow that the body casts away from the Sun. */
export function inShadow(body: BodyId, position: Vec3, states: BodyRecord<State>): boolean {
  const toSun = subtract(states.sun.position, states[body].position);
  const sun = normalize(toSun);
  const behind = -dot(position, sun);
  const { radiusKm } = BODIES[body];
  const shrink = (BODIES.sun.radiusKm - radiusKm) / length(toSun);
  return behind > 0 && length(reject(position, sun)) < radiusKm - behind * shrink;
}

/** True while the body hides Earth, so that no radio signal gets through. */
export function hidesEarth(body: BodyId, position: Vec3, states: BodyRecord<State>): boolean {
  if (body === 'earth') return false;
  const toEarth = subtract(subtract(states.earth.position, states[body].position), position);
  const direction = normalize(toEarth);
  const along = -dot(position, direction);
  return along > 0 && length(reject(position, direction)) < BODIES[body].radiusKm;
}

function check(flight: Flight, from: Vec3, states: BodyRecord<State>, dt: number): void {
  const { spec, position, pole } = flight;
  const height = heightRatio(spec.body, position, pole);
  if (height < 0) return lose(flight, 'crash');
  for (const rock of flight.rocks) {
    const path = subtract(position, from);
    const along = clamp(dot(subtract(rock.position, from), path) / dot(path, path), 0, 1);
    const gap = length(subtract(add(from, scale(path, along)), rock.position)) / rock.radiusKm;
    if (gap < 1 && !(flight.passed.has(rock) && flight.ship.hits > 0)) {
      flight.passed.add(rock);
      hit(flight, 'rock');
      if (flight.phase === 'lost') return;
    }
    // Along 1 means still approaching, so the closest point is yet to come.
    if (gap < NEAR_RADII && along < 1 && !flight.passed.has(rock)) {
      flight.passed.add(rock);
      flight.nearMisses += 1;
      flight.energy = Math.min(1, flight.energy + NEAR_ENERGY);
      flight.events.push('near');
    }
  }
  const gate = flight.gates[flight.nextGate];
  let smashed = false;
  if (spec.body === 'saturn') {
    const through = crossing(from, position, ZERO, pole);
    if (through && ringTransmission(length(through)) < SAFE_TRANSMISSION) {
      hit(flight, 'rings');
      if (flight.phase === 'lost') return;
      // Turning back would mean crossing the ice again, so a gate just beside counts.
      smashed = gate !== undefined && length(subtract(through, gate.position)) < gate.radiusKm * ARMOURED_GATE;
    }
  }
  if (gate) {
    const through = crossing(from, position, gate.position, gate.normal);
    if (smashed || (through && length(subtract(through, gate.position)) < gate.radiusKm)) {
      flight.nextGate += 1;
      flight.gateTimes.push(flight.elapsed);
      flight.energy = Math.min(1, flight.energy + GATE_ENERGY);
      if (flight.nextGate === flight.gates.length) {
        flight.phase = 'won';
        flight.events.push('won');
        return;
      }
      flight.events.push('gate');
    }
  }
  if (spec.radiation && height < spec.radiation.withinRadii) {
    const depth = 1 - height / spec.radiation.withinRadii;
    flight.shield -= spec.radiation.drainPerSecond * flight.ship.radiation * depth * depth * dt;
    if (flight.shield <= 0) return lose(flight, 'radiation');
  }
  if (length(position) > LOST_RADII * BODIES[spec.body].radiusKm) return lose(flight, 'away');
  if (flight.elapsed >= spec.limit) {
    flight.elapsed = spec.limit;
    if (spec.storm && inShadow(spec.body, position, states)) {
      flight.phase = 'won';
      flight.events.push('won');
      return;
    }
    lose(flight, spec.storm ? 'storm' : 'time');
  }
}

/** Advances the flight by `deltaSeconds` of play, in steps of a fixed length. */
export function stepFlight(
  flight: Flight,
  controls: Controls,
  states: BodyRecord<State>,
  deltaSeconds: number,
): void {
  flight.remainder += deltaSeconds;
  while (flight.remainder >= STEP_SECONDS) {
    flight.remainder -= STEP_SECONDS;
    if (flight.phase === 'countdown') {
      const before = Math.ceil(flight.countdown);
      flight.countdown = Math.max(0, flight.countdown - STEP_SECONDS);
      if (flight.countdown === 0) {
        flight.phase = 'flying';
        flight.events.push('go');
      } else if (Math.ceil(flight.countdown) < before) flight.events.push('count');
      continue;
    }
    if (flight.phase !== 'flying') {
      flight.remainder = 0;
      return;
    }
    flight.elapsed += STEP_SECONDS;
    const from = flight.position;
    turn(flight, controls, STEP_SECONDS);
    push(flight, controls, states, STEP_SECONDS);
    check(flight, from, states, STEP_SECONDS);
  }
}

/** Date in the simulation. */
export const flightTime = (flight: Flight): number =>
  flight.spec.startMs + flight.elapsed * flight.spec.timeScale * 1000;

export type Stars = 1 | 2 | 3;
export const starsFor = (spec: FlightSpec, seconds: number): Stars =>
  seconds <= spec.gold ? 3 : seconds <= spec.silver ? 2 : 1;

/** Steers for the next gate and around the planet. Tests use it to prove that a mission can be won. */
export function autopilot(flight: Flight, useBoost: boolean): Controls {
  const gate = flight.gates[flight.nextGate];
  if (!gate) return { ...NO_CONTROLS };
  const { radiusKm } = BODIES[flight.spec.body];
  const toGate = subtract(gate.position, flight.position);
  let direction = normalize(toGate);
  // Raise the aim while the planet is in the way.
  const along = clamp(-dot(flight.position, direction), 0, length(toGate));
  const nearest = add(flight.position, scale(direction, along));
  const clearance = length(nearest) / radiusKm;
  if (along > 0 && clearance < 1.05) {
    direction = normalize(add(direction, scale(normalize(nearest), 0.25 + 1.6 * (1.05 - clearance))));
  }
  const reach = length(flight.velocity) * flight.spec.timeScale * 1.1;
  for (const rock of flight.rocks) {
    const toRock = subtract(rock.position, flight.position);
    const distance = dot(toRock, direction);
    if (distance < 0 || distance > reach) continue;
    const miss = subtract(scale(direction, distance), toRock);
    const wanted = rock.radiusKm * 1.7;
    if (length(miss) < wanted) {
      direction = normalize(add(scale(direction, distance), scale(normalize(miss), wanted - length(miss) + rock.radiusKm * 0.3)));
    }
  }
  const right = cross(flight.forward, flight.up);
  const ahead = dot(direction, flight.forward);
  const yaw = Math.atan2(dot(direction, right), ahead);
  const pitch = Math.atan2(dot(direction, flight.up), Math.hypot(ahead, dot(direction, right)));
  return {
    yaw: clamp(yaw * 3.5, -1, 1),
    pitch: clamp(pitch * 3.5, -1, 1),
    boost: useBoost && ahead > 0.97,
    brake: ahead < 0.3,
  };
}
