import { add, scale, subtract, ZERO, type Vec3 } from '../coordinates/vec3';
import type { FocusId } from '../missions/craft';

export const MAX_DISTANCE_KM = 6e10;
const MIN_DISTANCE_RADII = 1.3;
export const ARRIVAL_DISTANCE_RADII = 4.5;
const MAX_PITCH = Math.PI / 2 - 0.01;
const DAMPING_PER_SECOND = 7;
const TRAVEL_SECONDS = 1.6;

type Positions = Readonly<Record<FocusId, Vec3>>;

/**
 * Orbit camera around a body. Distances are km; angles are radians in the ecliptic frame.
 * Positions and radii passed in are display values, which differ from physical ones on the map.
 */
export interface OrbitCamera {
  focus: FocusId;
  yaw: number;
  pitch: number;
  distanceKm: number;
  goalYaw: number;
  goalPitch: number;
  goalDistanceKm: number;
  /** 1 is the normal lens. A telescope view magnifies more. */
  magnification: number;
  goalMagnification: number;
  /** Where the look-at point was, relative to the new focus, when travel began. */
  travelFrom: Vec3;
  /** 0 at departure, 1 on arrival. */
  travelProgress: number;
}

export interface CameraGoal {
  focus: FocusId;
  distanceKm: number;
  yaw?: number;
  pitch?: number;
  magnification?: number;
}

const clamp = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), max);
export const smoothstep = (t: number): number => t * t * (3 - 2 * t);

export function createOrbitCamera(goal: Required<Omit<CameraGoal, 'magnification'>>): OrbitCamera {
  return {
    ...goal,
    goalYaw: goal.yaw,
    goalPitch: goal.pitch,
    goalDistanceKm: goal.distanceKm,
    magnification: 1,
    goalMagnification: 1,
    travelFrom: ZERO,
    travelProgress: 1,
  };
}

function lookAtPoint(camera: OrbitCamera, positions: Positions): Vec3 {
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

/** Angles that place the camera on the side of the focus that `direction` points to. */
export function anglesTowards(direction: Vec3): { yaw: number; pitch: number } {
  return {
    yaw: Math.atan2(direction[1], direction[0]),
    pitch: Math.atan2(direction[2], Math.hypot(direction[0], direction[1])),
  };
}

/** Moves less when magnified, so a drag feels the same through a telescope. */
export function rotateBy(camera: OrbitCamera, yaw: number, pitch: number): void {
  camera.goalYaw += yaw / camera.magnification;
  camera.goalPitch = clamp(
    camera.goalPitch + pitch / camera.magnification,
    -MAX_PITCH,
    MAX_PITCH,
  );
}

/** Camera yaw that shows a body's sunlit side with the terminator in view. */
export function daylightYaw(position: Vec3): number {
  return Math.atan2(-position[1], -position[0]) + 1;
}

export function cameraPosition(camera: OrbitCamera, positions: Positions): Vec3 {
  return add(lookAtPoint(camera, positions), scale(viewOffset(camera), camera.distanceKm));
}

/** Zooms multiplicatively, so one step feels the same at 10,000 km and at 1 AU. */
export function zoomBy(camera: OrbitCamera, logStep: number, focusRadiusKm: number): void {
  camera.goalDistanceKm = clamp(
    camera.goalDistanceKm * Math.exp(logStep),
    focusRadiusKm * MIN_DISTANCE_RADII,
    MAX_DISTANCE_KM,
  );
}

export function travelTo(
  camera: OrbitCamera,
  goal: CameraGoal,
  positions: Positions,
  instant: boolean,
): void {
  camera.travelFrom = subtract(lookAtPoint(camera, positions), positions[goal.focus]);
  camera.travelProgress = instant ? 1 : 0;
  camera.focus = goal.focus;
  camera.goalDistanceKm = goal.distanceKm;
  camera.goalMagnification = goal.magnification ?? 1;
  if (goal.yaw !== undefined) {
    // Turn the short way round.
    const turn = goal.yaw - camera.yaw;
    camera.goalYaw = camera.yaw + Math.atan2(Math.sin(turn), Math.cos(turn));
  }
  if (goal.pitch !== undefined) camera.goalPitch = clamp(goal.pitch, -MAX_PITCH, MAX_PITCH);
  if (instant) {
    camera.distanceKm = camera.goalDistanceKm;
    camera.magnification = camera.goalMagnification;
    camera.yaw = camera.goalYaw;
    camera.pitch = camera.goalPitch;
  }
}

/** Frame-rate-independent damping towards the goals. */
export function updateOrbitCamera(camera: OrbitCamera, deltaSeconds: number): void {
  const blend = 1 - Math.exp(-DAMPING_PER_SECOND * deltaSeconds);
  camera.yaw += (camera.goalYaw - camera.yaw) * blend;
  camera.pitch += (camera.goalPitch - camera.pitch) * blend;
  camera.distanceKm *= Math.pow(camera.goalDistanceKm / camera.distanceKm, blend);
  camera.magnification *= Math.pow(camera.goalMagnification / camera.magnification, blend);
  camera.travelProgress = Math.min(1, camera.travelProgress + deltaSeconds / TRAVEL_SECONDS);
}
