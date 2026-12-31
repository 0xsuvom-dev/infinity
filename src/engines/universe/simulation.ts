import { bodyPositions, type BodyPositions } from '../astronomy/ephemeris';
import { cameraPosition, createOrbitCamera, updateOrbitCamera, type OrbitCamera } from '../camera/orbitCamera';
import type { Vec3 } from '../coordinates/vec3';
import { FrameStats } from '../performance/frameStats';
import { advanceTime, utcMsToJdTdb } from '../time/time';

/**
 * Authoritative per-frame state. It lives outside React because it changes every
 * frame; components read it from frame callbacks or timers, never as props.
 */
export interface Simulation {
  utcMs: number;
  positions: BodyPositions;
  camera: OrbitCamera;
  cameraPosition: Vec3;
  frameStats: FrameStats;
  drawCalls: number;
  triangles: number;
}

export function createSimulation(utcMs: number): Simulation {
  const positions = bodyPositions(utcMsToJdTdb(utcMs));
  // Start with the sunlit side and the terminator both in view.
  const towardsSun = Math.atan2(-positions.earth[1], -positions.earth[0]);
  const camera = createOrbitCamera('earth', towardsSun + 1, 0.25);
  return {
    utcMs,
    positions,
    camera,
    cameraPosition: cameraPosition(camera, positions),
    frameStats: new FrameStats(),
    drawCalls: 0,
    triangles: 0,
  };
}

/** Advances one frame. Returns true if time stopped at the edge of the supported range. */
export function stepSimulation(sim: Simulation, deltaSeconds: number, rate: number): boolean {
  const { utcMs, hitLimit } = advanceTime(sim.utcMs, deltaSeconds, rate);
  sim.utcMs = utcMs;
  sim.positions = bodyPositions(utcMsToJdTdb(utcMs));
  updateOrbitCamera(sim.camera, deltaSeconds);
  sim.cameraPosition = cameraPosition(sim.camera, sim.positions);
  return hitLimit;
}

export const simulation = createSimulation(Date.now());
