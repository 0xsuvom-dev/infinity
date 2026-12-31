import type { Vec3 } from './vec3';

/**
 * Converts an authoritative position to camera-relative render space (ENG-002).
 *
 * Input:  heliocentric ecliptic J2000, km, z towards the ecliptic north pole.
 * Output: camera at the origin, km, y up (three.js convention).
 *
 * The subtraction happens in double precision, before any value reaches the
 * GPU as float32, so precision is highest where the camera is.
 */
export function toRenderSpace(position: Vec3, cameraPosition: Vec3): Vec3 {
  const x = position[0] - cameraPosition[0];
  const y = position[1] - cameraPosition[1];
  const z = position[2] - cameraPosition[2];
  return [x, z, -y];
}
