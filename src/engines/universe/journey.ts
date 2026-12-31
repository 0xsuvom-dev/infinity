import { BODIES, type BodyId } from '../astronomy/bodies';
import {
  ARRIVAL_DISTANCE_RADII,
  cameraPosition,
  daylightYaw,
  smoothstep,
  type OrbitCamera,
} from '../camera/orbitCamera';
import { AU_KM } from '../coordinates/mapScale';
import { add, scale, subtract, ZERO, type Vec3 } from '../coordinates/vec3';
import type { Simulation } from './simulation';

/*
 * The scroll sequence of the start screen: one pull-back from Earth to the whole Solar System,
 * then a flight to Saturn. Scrolling sets `goal`, counted in stops, and the camera follows.
 * Everything is the live scene at true scale.
 */

export const JOURNEY_STOPS = ['start', 'earth', 'moon', 'sun', 'planets', 'saturn'] as const;
export const LAST_STOP = JOURNEY_STOPS.length - 1;

const FOLLOW_PER_SECOND = 5;
/**
 * Stops per second. One swipe can scroll past several stops, and each must still be readable,
 * so the camera slows down near a stop until its text has been shown long enough.
 */
const FASTEST = { reading: 0.25, forward: 0.9, back: 2 };
const READING_SECONDS = 1.6;
/** Within this many stops of a text. */
const NEAR = 0.25;
/** Scrolling this far towards a stop is enough to go there. */
const COMMIT = 0.12;
const SETTLED = 1e-3;

/** Where scrolling should come to rest, so that it never ends between two texts. */
export function restingStop(position: number, forward: boolean): number {
  return forward ? Math.ceil(position - COMMIT) : Math.floor(position + COMMIT);
}

export interface Pose {
  focus: BodyId;
  yaw: number;
  pitch: number;
  distanceKm: number;
  /** How far below the middle the focus appears, as a fraction of the picture's height. */
  lower: number;
}

export interface Journey {
  /** Stop the player has scrolled to. Fractions lie between two stops. */
  goal: number;
  /** Where the camera is. It follows `goal` smoothly, because a mouse wheel moves in steps. */
  progress: number;
  /** The view that scrolling started from. Undefined while the camera is free. */
  start: Pose | undefined;
  lower: number;
  /** Seconds spent near the stop `readingStop`. */
  readingSeconds: number;
  readingStop: number;
}

export const createJourney = (): Journey => ({
  goal: 0,
  progress: 0,
  start: undefined,
  lower: 0,
  readingSeconds: 0,
  readingStop: 0,
});

/** Top speed now, in stops per second. */
function fastestForward(journey: Journey, deltaSeconds: number): number {
  const { progress, goal } = journey;
  const stop = Math.round(progress);
  if (stop === 0 || Math.abs(progress - stop) > NEAR) return FASTEST.forward;
  if (stop !== journey.readingStop) {
    journey.readingStop = stop;
    journey.readingSeconds = 0;
  }
  journey.readingSeconds += deltaSeconds;
  const passing = goal > stop + SETTLED;
  return passing && journey.readingSeconds < READING_SECONDS ? FASTEST.reading : FASTEST.forward;
}

const yawOf = (v: Vec3): number => Math.atan2(v[1], v[0]);

/** The view at each stop. They depend on where the bodies are now. */
export function journeyPoses(sim: Simulation, start: Pose): Pose[] {
  const earth = sim.states.earth.position;
  // Seen from a quarter turn before a body, that body lies to the right, clear of the text.
  const earthOnRight = yawOf(earth) - Math.PI / 2;
  const moonOnRight = yawOf(subtract(sim.states.moon.position, earth)) - Math.PI / 2;
  return [
    start,
    { ...start, distanceKm: 2.2 * BODIES.earth.radiusKm, lower: 0.45 },
    // From above, half of Earth is lit on any date and the Sun is out of view.
    { focus: 'earth', yaw: moonOnRight, pitch: 1.2, distanceKm: 1.3e6, lower: 0 },
    { focus: 'sun', yaw: earthOnRight, pitch: 0.5, distanceKm: 4.2 * AU_KM, lower: 0 },
    { focus: 'sun', yaw: earthOnRight, pitch: 0.95, distanceKm: 85 * AU_KM, lower: 0 },
    {
      focus: 'saturn',
      yaw: daylightYaw(sim.states.saturn.position),
      pitch: 0.35,
      distanceKm: 7 * BODIES.saturn.radiusKm,
      lower: 0,
    },
  ];
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** View between stops, and the point the camera looks at. */
export function poseAt(
  poses: readonly Pose[],
  progress: number,
  positionOf: (id: BodyId) => Vec3,
): Pose & { lookAt: Vec3 } {
  const index = Math.min(Math.max(Math.floor(progress), 0), poses.length - 2);
  const from = poses[index];
  const to = poses[index + 1];
  if (!from || !to) throw new Error('A journey needs two stops');
  // Slow near each stop, so the view rests while its text is read.
  const t = smoothstep(Math.min(Math.max(progress - index, 0), 1));
  const distanceKm = from.distanceKm * (to.distanceKm / from.distanceKm) ** t;
  const turn = to.yaw - from.yaw;
  // Sideways movement in step with distance keeps the new focus from rushing past.
  const moved =
    from.focus === to.focus
      ? 0
      : (distanceKm - from.distanceKm) / (to.distanceKm - from.distanceKm);
  const origin = positionOf(from.focus);
  return {
    focus: t < 0.5 ? from.focus : to.focus,
    yaw: from.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * t,
    pitch: mix(from.pitch, to.pitch, t),
    distanceKm,
    lower: mix(from.lower, to.lower, t),
    lookAt: add(origin, scale(subtract(positionOf(to.focus), origin), moved)),
  };
}

function place(camera: OrbitCamera, pose: Pose, fromFocus: Vec3): void {
  camera.focus = pose.focus;
  camera.yaw = camera.goalYaw = pose.yaw;
  camera.pitch = camera.goalPitch = pose.pitch;
  camera.distanceKm = camera.goalDistanceKm = pose.distanceKm;
  camera.travelFrom = fromFocus;
  camera.travelProgress = 0;
}

/**
 * Moves the camera along the sequence. Call after `stepSimulation`.
 * With `instant` there is no movement: the view cuts from stop to stop.
 */
export function stepJourney(sim: Simulation, deltaSeconds: number, instant: boolean): void {
  const { journey, camera } = sim;
  if (instant) journey.progress = Math.round(journey.goal);
  else {
    const gap = journey.goal - journey.progress;
    journey.progress =
      Math.abs(gap) < SETTLED
        ? journey.goal
        : journey.progress +
          Math.min(
            Math.max(gap * (1 - Math.exp(-FOLLOW_PER_SECOND * deltaSeconds)), -FASTEST.back * deltaSeconds),
            fastestForward(journey, deltaSeconds) * deltaSeconds,
          );
  }
  if (journey.progress === 0 && !journey.start) return;
  // The sequence is at true scale, so it waits for a closing map.
  if (sim.mapBlend > 0) return;

  journey.start ??= {
    focus: 'earth',
    yaw: camera.yaw,
    pitch: camera.pitch,
    distanceKm: ARRIVAL_DISTANCE_RADII * BODIES.earth.radiusKm,
    lower: 0,
  };
  const pose = poseAt(
    journeyPoses(sim, journey.start),
    journey.progress,
    (id) => sim.states[id].position,
  );
  place(camera, pose, subtract(pose.lookAt, sim.states[pose.focus].position));
  journey.lower = pose.lower;
  sim.cameraPosition = cameraPosition(camera, sim.display.positions);
  if (journey.progress === 0) {
    // Back at the top: the slow turn of the start screen takes over again.
    journey.start = undefined;
    camera.travelFrom = ZERO;
    camera.travelProgress = 1;
  }
}
