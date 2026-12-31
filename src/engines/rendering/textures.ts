import { SRGBColorSpace, TextureLoader, type Texture } from 'three';
import { BODIES } from '../astronomy/bodies';
import type { FocusId } from '../missions/craft';
import type { Quality } from './quality';
import manifest from './data/textures.json';

type MapName = keyof typeof manifest.maps;

/** Bodies with a global map. Venus shows cloud tops; Uranus and Neptune have no public map. */
export const MAPPED_BODIES = ['mercury', 'earth', 'moon', 'mars', 'jupiter', 'saturn'] as const;
export type MappedBody = (typeof MAPPED_BODIES)[number];
export const isMapped = (id: FocusId): id is MappedBody =>
  (MAPPED_BODIES as readonly FocusId[]).includes(id);

/** Scales a map so its average reflectance equals the body's measured albedo. */
export function mapGain(id: MappedBody): number {
  // Blue Marble is already surface reflectance; clouds and air add the rest of Earth's albedo.
  if (id === 'earth') return 1;
  return (BODIES[id].geometricAlbedo ?? 1) / manifest.maps[id].meanLuminance;
}

const loader = new TextureLoader();

export async function loadMap(
  name: MapName,
  width: Quality['textureWidth'],
  anisotropy: number,
): Promise<Texture> {
  const texture = await loader.loadAsync(
    `${import.meta.env.BASE_URL}data/textures/${name}-${width}.jpg`,
  );
  // The packed Earth layers are data, not colour.
  if (name !== 'earth-layers') texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}
