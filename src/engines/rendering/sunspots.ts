import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three';
import { solarDirection, type SunspotGroup } from '../astronomy/solarActivity';

/*
 * The record gives each group's place, total area, class and spot count. It does not give the
 * shape of single spots, so those are laid out here by the usual pattern: a large leading spot,
 * a smaller following one farther from the equator, and small spots around them.
 */

const DEG = Math.PI / 180;
export const MAX_GROUPS = 48;
export const MAX_SPOTS = 22;
const WIDTH = MAX_SPOTS + 1;
/** Shares of the area in the leading and following spots, by compactness. */
const MAIN_SHARES = [[0.5, 0.25], [0.38, 0.22], [0.26, 0.16]] as const;

export interface Spot {
  /** Offset from the group's centre, radians: west (the way the Sun turns) and north. */
  readonly west: number;
  readonly north: number;
  /** Outer edge of the penumbra, radians. */
  readonly radius: number;
}

/** Radius in radians of a round spot with an area in millionths of the hemisphere. */
export const spotRadius = (area: number): number => Math.sqrt(2e-6 * area);

/** Repeatable random numbers, so a group keeps its shape from frame to frame. */
function randomFrom(seed: number): () => number {
  let state = Math.imul(seed + 1, 0x9e3779b1);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x6d2b79f5;
    const mixed = Math.imul(state ^ (state >>> 13), 0x297a2d39);
    return ((mixed ^ (mixed >>> 16)) >>> 0) / 2 ** 32;
  };
}

/** Spots whose areas add up to the recorded area of the group. */
export function layoutSpots(group: SunspotGroup): Spot[] {
  const { area, lengthDeg, latitudeDeg } = group;
  const random = randomFrom(group.number);
  const bipolar = lengthDeg >= 1 && group.spots !== 1;
  const main = bipolar ? 2 : 1;
  // Older records have no count, so larger groups get more small spots.
  const count = group.spots || Math.round(2 + Math.sqrt(area) / 3);
  const small = Math.min(Math.max(count - main, 0), MAX_SPOTS - main);
  const half = (Math.max(lengthDeg, 2) / 2) * 0.8 * DEG;
  // Joy's law: the leading spot lies nearer the equator, more so at higher latitudes.
  const tilt = -Math.tan(0.5 * latitudeDeg * DEG);

  const shares: number[] = bipolar
    ? [...(MAIN_SHARES[group.compactness] ?? MAIN_SHARES[0])]
    : [small > 0 ? 0.85 : 1];
  const places: [number, number][] = bipolar ? [[half, half * tilt], [-half, -half * tilt]] : [[0, 0]];
  const rest = 1 - shares.reduce((sum, share) => sum + share, 0);
  const weights = Array.from({ length: small }, () => 0.15 + random() ** 2);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  for (const weight of weights) {
    // Small spots gather around both main spots, unless the group is compact.
    const crowding = 2 - 0.7 * group.compactness;
    const along = bipolar
      ? (random() < 0.5 ? -1 : 1) * (1 - random() ** crowding * 0.95)
      : random() * 2 - 1;
    const across = (random() + random() - 1) * (0.35 * half + spotRadius(area) * 0.8);
    shares.push((rest * weight) / total);
    places.push([along * half * 1.1, along * half * tilt + across]);
  }
  const scale = small === 0 && rest > 0 ? 1 / (1 - rest) : 1;
  return places.map(([west, north], i) => ({
    west,
    north,
    radius: spotRadius(area * (shares[i] ?? 0) * scale),
  }));
}

/** One row per group: direction and reach first, then its spots. */
export function createSpotTexture(): DataTexture {
  const texture = new DataTexture(
    new Float32Array(WIDTH * MAX_GROUPS * 4), WIDTH, MAX_GROUPS, RGBAFormat, FloatType,
  );
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Writes the largest groups and returns how many there are. */
export function writeSpots(texture: DataTexture, groups: readonly SunspotGroup[]): number {
  const data = texture.image.data as Float32Array;
  data.fill(0);
  const shown = groups.slice(0, MAX_GROUPS);
  shown.forEach((group, row) => {
    const spots = layoutSpots(group);
    const reach = Math.max(...spots.map((s) => Math.hypot(s.west, s.north) + s.radius));
    const start = row * WIDTH * 4;
    data.set([...solarDirection(group.latitudeDeg, group.longitudeDeg), reach], start);
    spots.forEach((s, i) => data.set([s.west, s.north, s.radius, 1], start + (i + 1) * 4));
  });
  texture.needsUpdate = true;
  return shown.length;
}
