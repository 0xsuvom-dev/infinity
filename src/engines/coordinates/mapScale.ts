import { BODIES, mapBodies, type BodyRecord } from '../astronomy/bodies';
import type { State } from '../astronomy/ephemeris';
import { CRAFT_ID, CRAFT_RADIUS_KM, type FocusId } from '../missions/craft';
import { add, length, scale, subtract, type Vec3 } from './vec3';

/*
 * The navigation map is a drawing, not a simulation (AST-003). It keeps every true
 * direction from the Sun, compresses distance to its square root, and enlarges bodies.
 * `blend` runs from 0 (true scale) to 1 (map).
 */

export const AU_KM = 149_597_870.7;
const EARTH_MAP_RADIUS_KM = 0.05 * AU_KM;
const RADIUS_EXPONENT = 0.35;
const MOON_MAP_DISTANCE_KM = 2.2 * EARTH_MAP_RADIUS_KM;
/** Spacecraft are only a label on the map; this sets how close the camera stops. */
const CRAFT_MAP_RADIUS_KM = 0.05 * AU_KM;
const MOON_MEAN_DISTANCE_KM = 384_400;

const MAP_RADII = mapBodies(
  (id) => EARTH_MAP_RADIUS_KM * (BODIES[id].radiusKm / BODIES.earth.radiusKm) ** RADIUS_EXPONENT,
);

/** Factor applied to a heliocentric vector of the given length. */
export function heliocentricFactor(distanceKm: number, blend: number): number {
  if (blend === 0 || distanceKm === 0) return 1;
  return 1 - blend + blend * Math.sqrt(AU_KM / distanceKm);
}

/** Factor applied to the Moon's offset from Earth. */
export function moonFactor(blend: number): number {
  return 1 - blend + (blend * MOON_MAP_DISTANCE_KM) / MOON_MEAN_DISTANCE_KM;
}

export interface Display {
  readonly positions: Readonly<Record<FocusId, Vec3>>;
  readonly radii: Readonly<Record<FocusId, number>>;
}

export function displayRadii(blend: number): Record<FocusId, number> {
  return {
    ...mapBodies((id) => BODIES[id].radiusKm * (MAP_RADII[id] / BODIES[id].radiusKm) ** blend),
    [CRAFT_ID]: CRAFT_RADIUS_KM * (CRAFT_MAP_RADIUS_KM / CRAFT_RADIUS_KM) ** blend,
  };
}

/**
 * Where and how large to draw everything. Never use the result for physics or read-outs.
 * Without a spacecraft its entry holds Earth's place, and nothing is drawn there.
 */
export function createDisplay(
  states: BodyRecord<State>,
  blend: number,
  craft: State = states.earth,
): Display {
  const place = (p: Vec3): Vec3 => scale(p, heliocentricFactor(length(p), blend));
  const earth = place(states.earth.position);
  const moonOffset = subtract(states.moon.position, states.earth.position);
  const positions = mapBodies((id) =>
    id === 'moon' ? add(earth, scale(moonOffset, moonFactor(blend))) : place(states[id].position),
  );
  return {
    positions: { ...positions, [CRAFT_ID]: place(craft.position) },
    radii: displayRadii(blend),
  };
}
