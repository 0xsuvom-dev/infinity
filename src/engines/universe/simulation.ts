import type { BodyId, BodyRecord } from '../astronomy/bodies';
import type { Ephemeris, State } from '../astronomy/ephemeris';
import {
  anglesTowards,
  ARRIVAL_DISTANCE_RADII,
  cameraPosition,
  createOrbitCamera,
  smoothstep,
  travelTo,
  updateOrbitCamera,
  type CameraGoal,
  type OrbitCamera,
} from '../camera/orbitCamera';
import { AU_KM, createDisplay, displayRadii, type Display } from '../coordinates/mapScale';
import { subtract, type Vec3 } from '../coordinates/vec3';
import { FrameStats } from '../performance/frameStats';
import { advanceTime, clampToSupportedRange, utcMsToJdTdb } from '../time/time';

const MAP_BLEND_SECONDS = 1.6;
const MAP_OVERVIEW = { focus: 'sun', distanceKm: 15 * AU_KM, pitch: 0.95 } as const;

/**
 * Authoritative per-frame state. It lives outside React because it changes every
 * frame; components read it from frame callbacks or timers, never as props.
 */
export interface Simulation {
  readonly ephemeris: Ephemeris;
  utcMs: number;
  jdTdb: number;
  /** Physical states. Use these for every read-out and calculation. */
  states: BodyRecord<State>;
  /** 0 is true scale, 1 is the navigation map. */
  mapBlend: number;
  mapGoal: 0 | 1;
  /** Drawing positions and radii, which differ from `states` on the map. */
  display: Display;
  camera: OrbitCamera;
  cameraPosition: Vec3;
  frameStats: FrameStats;
  drawCalls: number;
  triangles: number;
}

export function createSimulation(ephemeris: Ephemeris, utcMs: number): Simulation {
  const jdTdb = utcMsToJdTdb(utcMs);
  const states = ephemeris.allStates(jdTdb);
  const display = createDisplay(states, 0);
  const camera = createOrbitCamera({
    focus: 'earth',
    distanceKm: display.radii.earth * ARRIVAL_DISTANCE_RADII,
    yaw: daylightYaw(states.earth.position),
    pitch: 0.25,
  });
  return {
    ephemeris,
    utcMs,
    jdTdb,
    states,
    mapBlend: 0,
    mapGoal: 0,
    display,
    camera,
    cameraPosition: cameraPosition(camera, display.positions),
    frameStats: new FrameStats(),
    drawCalls: 0,
    triangles: 0,
  };
}

export function setTime(sim: Simulation, utcMs: number): void {
  sim.utcMs = clampToSupportedRange(utcMs);
  sim.jdTdb = utcMsToJdTdb(sim.utcMs);
  sim.states = sim.ephemeris.allStates(sim.jdTdb);
  sim.display = createDisplay(sim.states, smoothstep(sim.mapBlend));
}

export function arrivalDistance(sim: Simulation, focus: BodyId): number {
  return displayRadii(sim.mapGoal)[focus] * ARRIVAL_DISTANCE_RADII;
}

/** Camera yaw that shows a body's sunlit side with the terminator in view. */
function daylightYaw(position: Vec3): number {
  return Math.atan2(-position[1], -position[0]) + 1;
}

/** Goes to a body at a comfortable distance, on its day side. */
export function goToBody(sim: Simulation, focus: BodyId, instant: boolean): void {
  const goal: CameraGoal = { focus, distanceKm: arrivalDistance(sim, focus) };
  if (focus !== 'sun') goal.yaw = daylightYaw(sim.states[focus].position);
  goTo(sim, goal, instant);
}

export function goTo(sim: Simulation, goal: CameraGoal, instant: boolean): void {
  travelTo(sim.camera, goal, sim.display.positions, instant);
}

/** Goes to a body, looking from the side that faces `viewFrom`. */
export function goToFacing(
  sim: Simulation,
  focus: BodyId,
  viewFrom: BodyId,
  instant: boolean,
): void {
  const direction = subtract(sim.states[viewFrom].position, sim.states[focus].position);
  goTo(
    sim,
    { focus, distanceKm: arrivalDistance(sim, focus), ...anglesTowards(direction) },
    instant,
  );
}

/** Switches between true scale and the map. Entering the map shows the whole system. */
export function setMap(sim: Simulation, map: boolean, returnTo: BodyId, instant: boolean): void {
  sim.mapGoal = map ? 1 : 0;
  if (instant) {
    sim.mapBlend = sim.mapGoal;
    sim.display = createDisplay(sim.states, sim.mapBlend);
  }
  goTo(
    sim,
    map
      ? MAP_OVERVIEW
      : { focus: returnTo, distanceKm: arrivalDistance(sim, returnTo), pitch: 0.25 },
    instant,
  );
}

/** Advances one frame. Returns true if time stopped at the edge of the supported range. */
export function stepSimulation(sim: Simulation, deltaSeconds: number, rate: number): boolean {
  const { utcMs, hitLimit } = advanceTime(sim.utcMs, deltaSeconds, rate);
  const step = deltaSeconds / MAP_BLEND_SECONDS;
  sim.mapBlend =
    sim.mapGoal === 1 ? Math.min(1, sim.mapBlend + step) : Math.max(0, sim.mapBlend - step);
  setTime(sim, utcMs);
  updateOrbitCamera(sim.camera, deltaSeconds);
  sim.cameraPosition = cameraPosition(sim.camera, sim.display.positions);
  return hitLimit;
}

/** The running simulation. Components that read it mount only after `startSimulation`. */
export let simulation: Simulation;

export function startSimulation(ephemeris: Ephemeris, utcMs: number): void {
  simulation = createSimulation(ephemeris, clampToSupportedRange(utcMs));
}
