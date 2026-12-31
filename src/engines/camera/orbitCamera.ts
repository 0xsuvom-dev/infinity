import type { BodyId } from '../astronomy/bodies';
import { BODIES } from '../astronomy/bodies';
import type { BodyPositions } from '../astronomy/ephemeris';
import { add, scale, subtract, ZERO, type Vec3 } from '../coordinates/vec3';

export const MAX_DISTANCE_KM = 1e9;
const MIN_DISTANCE_RADII = 1.3;
const ARRIVAL_DISTANCE_RADII = 4.5;
const MAX_PITCH = Math.PI / 2 - 0.01;
const DAMPING_PER_SECOND = 7;
const TRAVEL_SECONDS = 1.6;

/** Orbit camera around a body. Distances are km; angles are radians in the ecliptic frame. */
export interface OrbitCamera {
  focus: BodyId;
  yaw: number;
  pitch: number;
  distanceKm: number;
  goalYaw: number;
  goalPitch: number;
  goalDistanceKm: number;
  /** Where the look-at point was, relative to the new focus, when travel began. */
  travelFrom: Vec3;
  /** 0 at departure, 1 on arrival. */
  travelProgress: number;
}

const clamp = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), max);
const smoothstep = (t: number): number => t * t * (3 - 2 * t);

function clampDistance(focus: BodyId, distanceKm: number): number {
  return clamp(distanceKm, BODIES[focus].radiusKm * MIN_DISTANCE_RADII, MAX_DISTANCE_KM);
}

export function createOrbitCamera(focus: BodyId, yaw: number, pitch: number): OrbitCamera {
  const distanceKm = BODIES[focus].radiusKm * ARRIVAL_DISTANCE_RADII;
  return {
    focus,
    yaw,
    pitch,
    distanceKm,
    goalYaw: yaw,
    goalPitch: pitch,
    goalDistanceKm: distanceKm,
    travelFrom: ZERO,
    travelProgress: 1,
  };
}

export function lookAtPoint(camera: OrbitCamera, positions: BodyPositions): Vec3 {
  const remaining = 1 - smoothstep(camera.travelProgress);
  return add(positions[camera.focus], scale(camera.travelFrom, remaining));
}

/** Unit vector from the look-at point to the camera. */
export function viewOffset(camera: OrbitCamera): Vec3 {
  const cosPitch = Math.cos(camera.pitch);
  return [
    cosPitch * Math.cos(camera.yaw),
    cosPitch * Math.sin(camera.yaw),
    Math.sin(camera.pitch),
  ];
}

export function cameraPosition(camera: OrbitCamera, positions: BodyPositions): Vec3 {
  return add(lookAtPoint(camera, positions), scale(viewOffset(camera), camera.distanceKm));
}

export function rotateBy(camera: OrbitCamera, yaw: number, pitch: number): void {
  camera.goalYaw += yaw;
  camera.goalPitch = clamp(camera.goalPitch + pitch, -MAX_PITCH, MAX_PITCH);
}

/** Zooms multiplicatively, so one step feels the same at 10,000 km and at 1 AU. */
export function zoomBy(camera: OrbitCamera, logStep: number): void {
  camera.goalDistanceKm = clampDistance(camera.focus, camera.goalDistanceKm * Math.exp(logStep));
}

export function travelTo(
  camera: OrbitCamera,
  focus: BodyId,
  positions: BodyPositions,
  instant: boolean,
): void {
  camera.travelFrom = subtract(lookAtPoint(camera, positions), positions[focus]);
  camera.travelProgress = instant ? 1 : 0;
  camera.focus = focus;
  camera.goalDistanceKm = BODIES[focus].radiusKm * ARRIVAL_DISTANCE_RADII;
  if (instant) camera.distanceKm = camera.goalDistanceKm;
}

/** Frame-rate-independent damping towards the goals. */
export function updateOrbitCamera(camera: OrbitCamera, deltaSeconds: number): void {
  const blend = 1 - Math.exp(-DAMPING_PER_SECOND * deltaSeconds);
  camera.yaw += (camera.goalYaw - camera.yaw) * blend;
  camera.pitch += (camera.goalPitch - camera.pitch) * blend;
  camera.distanceKm *= Math.pow(camera.goalDistanceKm / camera.distanceKm, blend);
  camera.travelProgress = Math.min(1, camera.travelProgress + deltaSeconds / TRAVEL_SECONDS);
}
