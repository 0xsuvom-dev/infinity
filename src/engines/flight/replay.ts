import { add, cross, normalize, scale, subtract, type Vec3 } from '../coordinates/vec3';
import { reject, rotate, type Phase } from './flight';
import { createPilot, type Pilot } from './pilot';
import { sampleAt, secondsOf, type Recording } from './recording';

/** A finished flight on screen again. Nothing is simulated: the ship follows its recording. */
export interface Replay {
  readonly recording: Recording;
  /** The finished flight, to go back to. */
  readonly finished: Pilot;
  readonly end: Phase;
  shot: number;
  forward: Vec3;
  up: Vec3;
}

/** Most look down, so that the planet is behind the ship. Radians around the ship and up, zoom, and radians per second around the ship. */
interface Shot { readonly around: number; readonly raise: number; readonly zoom: number; readonly drift: number }
const CHASE: Shot = { around: 0, raise: 0, zoom: 0.74, drift: 0 };
const SHOTS: readonly Shot[] = [
  CHASE,
  { around: 2.5, raise: -0.5, zoom: 0.85, drift: 0.1 },
  { around: 1.35, raise: -0.42, zoom: 0.75, drift: 0.12 },
  { around: -0.5, raise: -0.75, zoom: 0.6, drift: -0.1 },
  { around: -2.7, raise: -0.35, zoom: 0.7, drift: 0.08 },
];
const SHOT_SECONDS = 4;
/** The end is seen from behind, so it is clear what happened. */
const LAST_SECONDS = 3;
const FOLLOW_RATE = 9;

export function createReplay(finished: Pilot): Pilot {
  const { flight, states, samples, ghost } = finished;
  const recording: Recording = { samples: [...samples], gateTimes: [...flight.gateTimes] };
  const [first] = samples;
  const start = first ?? flight;
  const pilot = createPilot(
    {
      ...flight, phase: 'flying', elapsed: 0, nextGate: 0, countdown: 0, events: [],
      position: start.position, velocity: start.velocity, forward: start.forward, up: start.up,
    },
    states,
  );
  pilot.ghost = ghost;
  pilot.replay = { recording, finished, end: flight.phase, shot: -1, forward: start.forward, up: start.up };
  return pilot;
}

/** Moves the ship and the camera of a replay on by one frame. */
export function stepReplay({ flight, ...pilot }: Pilot, replay: Replay, deltaSeconds: number, calm: boolean): Pick<Pilot, 'viewForward' | 'viewUp' | 'zoom'> {
  const { recording } = replay;
  const end = secondsOf(recording);
  if (flight.phase === 'flying') {
    flight.elapsed = Math.min(flight.elapsed + deltaSeconds, end);
    const state = sampleAt(recording, flight.elapsed, flight.spec.timeScale);
    if (state) {
      const { position, velocity, forward, up, yawRate, boosting } = state;
      Object.assign(flight, { position, velocity, forward, up, yawRate, boosting });
    }
    const passed = recording.gateTimes.filter((time) => time <= flight.elapsed).length;
    if (flight.elapsed >= end) {
      flight.nextGate = recording.gateTimes.length;
      flight.phase = replay.end;
      flight.events.push(replay.end === 'won' ? 'won' : 'lost');
    } else if (passed > flight.nextGate) {
      flight.nextGate = passed;
      flight.events.push('gate');
    }
  }
  const last = end - flight.elapsed < LAST_SECONDS;
  const index = last ? SHOTS.length : Math.floor(flight.elapsed / SHOT_SECONDS) % SHOTS.length;
  const cut = index !== replay.shot;
  replay.shot = index;
  const { around, raise, zoom, drift } = SHOTS[index] ?? CHASE;
  const blend = cut ? 1 : 1 - Math.exp(-FOLLOW_RATE * deltaSeconds);
  const follow = (from: Vec3, to: Vec3) => normalize(add(from, scale(subtract(to, from), blend)));
  replay.forward = follow(replay.forward, flight.forward);
  replay.up = normalize(reject(follow(replay.up, flight.up), replay.forward));
  const turned = calm || last ? 0 : drift * (flight.elapsed % SHOT_SECONDS);
  const level = rotate(replay.forward, replay.up, around + turned);
  const viewForward = rotate(level, normalize(cross(level, replay.up)), raise);
  return {
    viewForward,
    viewUp: normalize(reject(replay.up, viewForward)),
    zoom: cut ? zoom : pilot.zoom,
  };
}
