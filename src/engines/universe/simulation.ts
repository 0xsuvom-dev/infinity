import { BODIES, type BodyId, type BodyRecord } from '../astronomy/bodies';
import type { Ephemeris, State } from '../astronomy/ephemeris';
import type { SolarActivity } from '../astronomy/solarActivity';
import {
  anglesTowards,
  ARRIVAL_DISTANCE_RADII,
  cameraPosition,
  createOrbitCamera,
  daylightYaw,
  rotateBy,
  smoothstep,
  travelTo,
  updateOrbitCamera,
  viewOffset,
  type CameraGoal,
  type OrbitCamera,
} from '../camera/orbitCamera';
import { AU_KM, createDisplay, displayRadii, type Display } from '../coordinates/mapScale';
import { add, cross, dot, length, normalize, scale, subtract, type Vec3 } from '../coordinates/vec3';
import { CRAFT_ID, type FocusId } from '../missions/craft';
import type { Trajectory } from '../missions/trajectory';
import { flightTime, rotate } from '../flight/flight';
import { DEPARTURE_MS, moonDistance, moonOrbit, stepTrip, type MoonTrip } from '../flight/moonTrip';
import { createReplay } from '../flight/replay';
import type { Performance } from '../flight/upgrades';
import { startMission, type Mission } from '../flight/missions';
import { createPilot, pilotCamera, stepPilot, type Pilot } from '../flight/pilot';
import { FrameStats } from '../performance/frameStats';
import { createJourney, type Journey } from './journey';
import { advanceTime, clampToSupportedRange, utcMsToJdTdb } from '../time/time';

/** Radians. Shows the ship from ahead and to the side. */
const HANGAR_ANGLE = 2.5;
const MAP_BLEND_SECONDS = 1.6;
const MAP_OVERVIEW = { focus: 'sun', distanceKm: 15 * AU_KM, pitch: 0.95 } as const;

/** Where a name belongs on the screen, -1 to 1 along each axis. */
export interface ScreenMark { x: number; y: number; shown: boolean }
export type TripMarks = Readonly<Record<'earth' | 'moon' | 'meeting', ScreenMark>>;
const noMark = (): ScreenMark => ({ x: 0, y: 0, shown: false });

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
  /** The game mission in progress. It moves the camera instead of `camera`. */
  pilot: Pilot | undefined;
  /** The trip to the Moon in progress. It moves time and the distance of `camera`. */
  trip: MoonTrip | undefined;
  readonly tripMarks: TripMarks;
  /** The scroll sequence of the start screen. */
  journey: Journey;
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
    pilot: undefined,
    trip: undefined,
    tripMarks: { earth: noMark(), moon: noMark(), meeting: noMark() },
    journey: createJourney(),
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

/** The planet's apparent size compared with the Sun's in the transit view. */
const TRANSIT_SIZE_RATIO = 1 / 12;
/** Radians from the middle to the top of the picture with the normal 45 degree lens. */
const HALF_VIEW = Math.PI / 8;
/** Part of the picture's height that the Sun fills in the transit view. */
const TRANSIT_SUN_HEIGHT = 0.45;

/**
 * Looks at a planet in front of the Sun from Earth's direction, through a telescope.
 * Close to the planet it would hide the Sun, and from Earth it would be only a speck.
 */
export function goToTransit(sim: Simulation, planet: BodyId, instant: boolean): void {
  const position = sim.states[planet].position;
  const sunDistance = length(subtract(sim.states.sun.position, position));
  const { radiusKm } = BODIES[planet];
  const sunRadius = BODIES.sun.radiusKm;
  // Solves radius / d = ratio * sunRadius / (sunDistance + d).
  const distanceKm =
    (radiusKm * sunDistance) / (TRANSIT_SIZE_RATIO * sunRadius - radiusKm);
  const sunAngle = sunRadius / (sunDistance + distanceKm);
  goTo(
    sim,
    {
      focus: planet,
      distanceKm,
      ...anglesTowards(subtract(sim.states.earth.position, position)),
      magnification: (Math.tan(HALF_VIEW) * TRANSIT_SUN_HEIGHT) / sunAngle,
    },
    instant,
  );
}

/** Angle between the focus and the Sun's centre, in Sun radii, as the camera sees them. */
export function sunOffsetInRadii(sim: Simulation): number {
  const { camera } = sim;
  const eye = add(stateOf(sim, camera.focus).position, scale(viewOffset(camera), camera.distanceKm));
  const toSun = subtract(sim.states.sun.position, eye);
  const cosine = dot(normalize(toSun), normalize(scale(viewOffset(camera), -1)));
  return Math.acos(Math.min(1, cosine)) / (BODIES.sun.radiusKm / length(toSun));
}

/** True once the Sun has left a telescope view, which would then be black. */
export const telescopeLostSun = (sim: Simulation): boolean =>
  sim.camera.goalMagnification > 1 && sim.camera.travelProgress === 1 && sunOffsetInRadii(sim) > 3;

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

/** Prepares a new attempt at a game mission, at its place and date. */
export function enterMission(sim: Simulation, mission: Mission, ship: Performance): Pilot {
  sim.trip = undefined;
  sim.mapGoal = 0;
  sim.mapBlend = 0;
  setTime(sim, mission.startMs);
  goToBody(sim, mission.body, true);
  sim.pilot = createPilot(startMission(mission, sim.states, ship), sim.states);
  return sim.pilot;
}

/** Shows the finished flight again. `endReplay` returns to it. */
export function startReplay(sim: Simulation): void {
  if (sim.pilot && !sim.pilot.replay) sim.pilot = createReplay(sim.pilot);
}
export function endReplay(sim: Simulation): void {
  if (sim.pilot?.replay) sim.pilot = sim.pilot.replay.finished;
}

/** Shows the ship on the day side of Earth, with the camera circling it. */
export function enterHangar(sim: Simulation, mission: Mission, ship: Performance): void {
  const pilot = enterMission(sim, mission, ship);
  const { flight, states } = pilot;
  const sun = normalize(subtract(states.sun.position, states[mission.body].position));
  flight.forward = normalize(cross(flight.pole, sun));
  flight.up = normalize(add(sun, scale(flight.pole, 0.6)));
  flight.up = normalize(subtract(flight.up, scale(flight.forward, dot(flight.up, flight.forward))));
  flight.position = scale(flight.up, 3 * BODIES[mission.body].radiusKm);
  pilot.viewUp = flight.up;
  pilot.viewForward = rotate(flight.forward, flight.up, HANGAR_ANGLE);
  pilot.showcase = true;
}

/** Advances a game mission by one frame. */
export function stepMission(sim: Simulation, pilot: Pilot, deltaSeconds: number, calm: boolean): void {
  stepPilot(pilot, deltaSeconds, calm);
  setTime(sim, flightTime(pilot.flight));
  sim.cameraPosition = add(sim.states[pilot.flight.spec.body].position, pilotCamera(pilot));
}

const TRIP_PLAN_KM = 1.2e6;
const TRIP_PITCH = { plan: 1.3, moon: 0.75 };
/** The Moon is about here when a ship arrives. */
const TRIP_SECONDS = 4 * 86_400;

/** Looks down on Earth and the Moon, with the meeting point to the right. */
export function enterTrip(sim: Simulation, trip: MoonTrip, instant: boolean): void {
  sim.pilot = undefined;
  sim.trip = trip;
  sim.mapGoal = 0;
  sim.mapBlend = 0;
  setTime(sim, DEPARTURE_MS);
  const { yaw } = anglesTowards(trip.skyAt(TRIP_SECONDS).moon);
  goTo(sim, { focus: 'earth', distanceKm: TRIP_PLAN_KM, yaw: yaw - Math.PI / 2, pitch: TRIP_PITCH.plan }, instant);
}

/** Advances the trip to the Moon by one frame. The camera keeps the ship and what it flies around in view. */
export function stepMoonTrip(sim: Simulation, trip: MoonTrip, deltaSeconds: number, instant: boolean): void {
  stepTrip(trip, deltaSeconds);
  setTime(sim, DEPARTURE_MS + trip.motion.seconds * 1000);
  const { camera } = sim;
  if (trip.phase !== 'plan') {
    if (trip.arrived && camera.focus !== 'moon') {
      goTo(sim, { focus: 'moon', distanceKm: camera.distanceKm, pitch: TRIP_PITCH.moon }, instant);
    }
    const reach = trip.phase === 'won'
      ? moonOrbit(trip).highKm + BODIES.moon.radiusKm
      : trip.arrived ? moonDistance(trip) : length(trip.motion.position);
    camera.goalDistanceKm = trip.arrived
      ? Math.min(Math.max(reach * 3, 9000), 160_000)
      : Math.min(Math.max(reach * 4, 45_000), TRIP_PLAN_KM);
  }
  updateOrbitCamera(camera, deltaSeconds);
  sim.cameraPosition = cameraPosition(camera, sim.display.positions);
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
