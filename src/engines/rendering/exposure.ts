import { BODIES, isBodyId, type BodyId } from '../astronomy/bodies';
import { AU_KM } from '../coordinates/mapScale';
import type { FocusId } from '../missions/craft';

/*
 * Camera exposure. Real sunlight falls with the square of distance, by a factor of 6,000
 * from Mercury to Neptune, so the camera meters for the body in focus as a photographer would.
 * Brightness is multiplied by the exposure before it reaches the half-float buffer.
 */

/** Displayed level of a sunlit surface that reflects as much as the focused body does. */
const METERED_LEVEL = 0.6;
/**
 * Brightness of the solar disc relative to a white surface in sunlight at 1 AU:
 * (distance / solar radius) squared, for a uniform disc.
 */
export const SUN_RADIANCE = (AU_KM / BODIES.sun.radiusKm) ** 2;
/** Displayed level of the Sun's disc when the camera is exposed for it. */
const SUN_LEVEL = 1.9;
/** A half-float buffer ends at 65,504, and bloom spreads very large values too far. */
const SUN_DISPLAY_LIMIT = 40;
const MAP_SUN_LEVEL = 3;
const ADAPTATION_SECONDS = 0.45;

/** Sunlight relative to 1 AU. */
export const irradiance = (distanceKm: number): number => (AU_KM / distanceKm) ** 2;

/** Near the albedo of the giant planets, so spacecraft and planet are both exposed well. */
const CRAFT_ALBEDO = 0.5;

const meterFor = (id: FocusId): number =>
  METERED_LEVEL / (isBodyId(id) ? (BODIES[id].geometricAlbedo ?? 1) : CRAFT_ALBEDO);

export function exposureFor(id: FocusId, distanceFromSunKm: number): number {
  return id === 'sun' ? SUN_LEVEL / SUN_RADIANCE : meterFor(id) / irradiance(distanceFromSunKm);
}

/** Moves exposure towards its goal evenly in stops, at the same speed for any frame rate. */
export function adaptExposure(current: number, goal: number, deltaSeconds: number): number {
  return goal * (current / goal) ** Math.exp(-deltaSeconds / ADAPTATION_SECONDS);
}

/** Light on a body, relative to white at 1 AU. The map lights and meters every body alike. */
export function sunlightLevel(
  id: BodyId,
  distanceFromSunKm: number,
  exposure: number,
  mapBlend: number,
): number {
  const physical = irradiance(distanceFromSunKm) * exposure;
  return physical + (meterFor(id) - physical) * mapBlend;
}

export const craftSunlight = (distanceFromSunKm: number, exposure: number): number =>
  irradiance(distanceFromSunKm) * exposure;

export function sunDiscLevel(exposure: number, mapBlend: number): number {
  const physical = Math.min(SUN_RADIANCE * exposure, SUN_DISPLAY_LIMIT);
  return physical + (MAP_SUN_LEVEL - physical) * mapBlend;
}

export function smoothstepBetween(low: number, high: number, value: number): number {
  const t = Math.min(Math.max((value - low) / (high - low), 0), 1);
  return t * t * (3 - 2 * t);
}
