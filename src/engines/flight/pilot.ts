import type { BodyRecord } from '../astronomy/bodies';
import type { State } from '../astronomy/ephemeris';
import { add, normalize, scale, subtract, type Vec3 } from '../coordinates/vec3';
import { NO_CONTROLS, reject, rotate, stepFlight, type Controls, type Flight } from './flight';
import { record, type Recording, type Sample } from './recording';
import { stepReplay, type Replay } from './replay';

/** One attempt at a mission, with the camera that follows the ship. */
export interface Pilot {
  readonly flight: Flight;
  /**
   * Positions at the start. The physics keeps them for the whole flight of at most two hours, so
   * that the same steering always gives the same result.
   */
  readonly states: BodyRecord<State>;
  readonly controls: Controls;
  /** This flight so far. */
  readonly samples: Sample[];
  /** An earlier flight to race against. */
  ghost: Recording | undefined;
  /** Set while a finished flight is shown again. */
  replay: Replay | undefined;
  /** False during the briefing and while paused. */
  running: boolean;
  viewForward: Vec3;
  viewUp: Vec3;
  /** Camera zoom. Below 1 is a wider view. */
  zoom: number;
  /** The ship is only on show, and the camera circles it. */
  showcase: boolean;
  /** Fades from 1 after armour took a hit. */
  jolt: number;
  /** Seconds since the flight ended. */
  ended: number;
  /** Ship's roll into turns, radians. Only for show. */
  bank: number;
  /** Where the next gate is on the screen, -1 to 1 along each axis. */
  marker: { x: number; y: number; ahead: boolean; distanceKm: number };
}

/** Behind and above the ship, km. */
const CAMERA_BEHIND_KM = 0.046;
const CAMERA_ABOVE_KM = 0.0165;
const FOLLOW_RATE = 6.5;
const VICTORY_TURN_RATE = 0.35;
const WIDE = 0.74;
const WIDE_BOOST = 0.58;

export const createPilot = (flight: Flight, states: BodyRecord<State>): Pilot => ({
  flight,
  states,
  controls: { ...NO_CONTROLS },
  samples: [],
  ghost: undefined,
  replay: undefined,
  running: false,
  viewForward: flight.forward,
  viewUp: flight.up,
  zoom: WIDE,
  showcase: false,
  jolt: 0,
  ended: 0,
  bank: 0,
  marker: { x: 0, y: 0, ahead: true, distanceKm: 0 },
});

/** Advances the flight and its camera by one frame. */
export function stepPilot(pilot: Pilot, deltaSeconds: number, calm: boolean): void {
  const { flight } = pilot;
  const { armour } = flight;
  if (pilot.running) {
    stepFlight(flight, pilot.controls, pilot.states, deltaSeconds);
    record(pilot.samples, flight);
  }
  pilot.jolt = flight.armour < armour ? 1 : pilot.jolt * Math.exp(-5 * deltaSeconds);
  const over = flight.phase === 'won' || flight.phase === 'lost';
  if (over) pilot.ended += deltaSeconds;
  if (pilot.replay) {
    Object.assign(pilot, stepReplay(pilot, pilot.replay, deltaSeconds, calm));
  } else if (flight.phase === 'won' || pilot.showcase) {
    // A lap of honour around the ship.
    if (!calm) pilot.viewForward = rotate(pilot.viewForward, pilot.viewUp, VICTORY_TURN_RATE * deltaSeconds);
  } else {
    const blend = 1 - Math.exp(-FOLLOW_RATE * deltaSeconds);
    const mix = (from: Vec3, to: Vec3) => normalize(add(from, scale(subtract(to, from), blend)));
    pilot.viewForward = mix(pilot.viewForward, flight.forward);
    pilot.viewUp = normalize(reject(mix(pilot.viewUp, flight.up), pilot.viewForward));
  }
  const ease = 1 - Math.exp(-4 * deltaSeconds);
  const zoomGoal = flight.boosting && !over && !calm ? WIDE_BOOST : WIDE;
  if (!pilot.replay) pilot.zoom += (zoomGoal - pilot.zoom) * ease;
  pilot.bank += ((over ? 0 : flight.yawRate * 0.55) - pilot.bank) * ease;
}

/** Camera position from the centre of the mission's body, km. */
export const pilotCamera = ({ flight, viewForward, viewUp }: Pilot): Vec3 =>
  add(
    flight.position,
    add(scale(viewForward, -CAMERA_BEHIND_KM), scale(viewUp, CAMERA_ABOVE_KM)),
  );
