import type { BodyId, BodyRecord } from '../astronomy/bodies';
import type { Ephemeris, State } from '../astronomy/ephemeris';
import type { SolarActivity } from '../astronomy/solarActivity';
import {
  anglesTowards,
  ARRIVAL_DISTANCE_RADII,
  cameraPosition,
  createOrbitCamera,
  rotateBy,
  smoothstep,
  travelTo,
  updateOrbitCamera,
  type CameraGoal,
  type OrbitCamera,
} from '../camera/orbitCamera';
import { AU_KM, createDisplay, displayRadii, type Display } from '../coordinates/mapScale';
import { length, subtract, type Vec3 } from '../coordinates/vec3';
import { CRAFT_ID, type FocusId } from '../missions/craft';
import type { Trajectory } from '../missions/trajectory';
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
  /** Observed sunspots and flares. Undefined until they have loaded. */
  solar: SolarActivity | undefined;
  /** The selected mission. Undefined until one has loaded. */
  trajectory: Trajectory | undefined;
  /** Physical state of the spacecraft. Undefined outside its mission. */
  craft: State | undefined;
  /** Keeps this body behind the spacecraft in view, until the player turns the camera. */
  chase: BodyId | undefined;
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
    solar: undefined,
    trajectory: undefined,
    craft: undefined,
    chase: undefined,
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
  sim.craft = sim.trajectory?.state(sim.jdTdb, (id) => sim.states[id]);
  sim.display = createDisplay(sim.states, smoothstep(sim.mapBlend), sim.craft);
}

/** Physical state of whatever the camera can look at. */
export function stateOf(sim: Simulation, id: FocusId): State {
  return id === CRAFT_ID ? (sim.craft ?? sim.states.earth) : sim.states[id];
}

export function arrivalDistance(sim: Simulation, focus: FocusId): number {
  return displayRadii(sim.mapGoal)[focus] * ARRIVAL_DISTANCE_RADII;
}

/** Camera yaw that shows a body's sunlit side with the terminator in view. */
function daylightYaw(position: Vec3): number {
  return Math.atan2(-position[1], -position[0]) + 1;
}

/** Goes to a body at a comfortable distance, on its day side. */
export function goToBody(sim: Simulation, focus: FocusId, instant: boolean): void {
  const goal: CameraGoal = { focus, distanceKm: arrivalDistance(sim, focus) };
  if (focus !== 'sun') goal.yaw = daylightYaw(stateOf(sim, focus).position);
  goTo(sim, goal, instant);
}

export function goTo(sim: Simulation, goal: CameraGoal, instant: boolean): void {
  sim.chase = undefined;
  travelTo(sim.camera, goal, sim.display.positions, instant);
}

/** Goes to a body, looking from the side that faces `viewFrom`. */
export function goToFacing(
  sim: Simulation,
  focus: FocusId,
  viewFrom: FocusId,
  instant: boolean,
): void {
  const direction = subtract(stateOf(sim, viewFrom).position, stateOf(sim, focus).position);
  goTo(
    sim,
    { focus, distanceKm: arrivalDistance(sim, focus), ...anglesTowards(direction) },
    instant,
  );
}

/** Turns from straight behind, so the spacecraft does not cover the planet. */
const CHASE_YAW = 0.3;
const CHASE_PITCH = 0.08;

function chaseAngles(sim: Simulation, target: BodyId): { yaw: number; pitch: number } {
  const { yaw, pitch } = anglesTowards(
    subtract(stateOf(sim, CRAFT_ID).position, sim.states[target].position),
  );
  return { yaw: yaw - CHASE_YAW, pitch: pitch + CHASE_PITCH };
}

/** Flies beside the spacecraft with a body in the background, and keeps it there. */
export function chaseCraft(sim: Simulation, target: BodyId, instant: boolean): void {
  goTo(
    sim,
    { focus: CRAFT_ID, distanceKm: arrivalDistance(sim, CRAFT_ID), ...chaseAngles(sim, target) },
    instant,
  );
  sim.chase = target;
}

/** Looks down on the Sun and the whole path so far. `reach` is the distance to include. */
export function viewJourney(sim: Simulation, reach: number, instant: boolean): void {
  goTo(sim, { focus: 'sun', distanceKm: Math.max(reach, 2 * AU_KM) * 2.8, pitch: 0.95 }, instant);
}

/** Paths explain the view from far away. Up close they are only lines across the picture. */
export const showsPaths = (sim: Simulation): boolean =>
  sim.mapBlend > 0 || sim.camera.distanceKm > 0.5 * AU_KM;

export const craftDistance = (sim: Simulation): number => length(stateOf(sim, CRAFT_ID).position);

/** Switches between true scale and the map. Entering the map shows the whole system. */
export function setMap(sim: Simulation, map: boolean, returnTo: FocusId, instant: boolean): void {
  sim.mapGoal = map ? 1 : 0;
  if (instant) {
    sim.mapBlend = sim.mapGoal;
    sim.display = createDisplay(sim.states, sim.mapBlend, sim.craft);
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
  if (sim.chase) {
    const { yaw, pitch } = chaseAngles(sim, sim.chase);
    const turn = yaw - sim.camera.goalYaw;
    sim.camera.goalYaw += Math.atan2(Math.sin(turn), Math.cos(turn));
    sim.camera.goalPitch = pitch;
  }
  updateOrbitCamera(sim.camera, deltaSeconds);
  sim.cameraPosition = cameraPosition(sim.camera, sim.display.positions);
  return hitLimit;
}

/** The running simulation. Components that read it mount only after `startSimulation`. */
export let simulation: Simulation;

export function startSimulation(ephemeris: Ephemeris, utcMs: number): void {
  simulation = createSimulation(ephemeris, clampToSupportedRange(utcMs));
}

/** The player turns the camera, which also ends an automatic view. */
export function turnCamera(yaw: number, pitch: number): void {
  simulation.chase = undefined;
  rotateBy(simulation.camera, yaw, pitch);
}
