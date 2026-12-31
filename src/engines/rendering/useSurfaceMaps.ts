import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { MeshStandardMaterial, Texture } from 'three';
import { useUiStore } from '../../stores/uiStore';
import { BODIES, type BodyId } from '../astronomy/bodies';
import { applyMap } from './surfaceMaterial';
import { isMapped, loadMap, MAPPED_BODIES, mapGain, type MappedBody } from './textures';

const BASE_WIDTH = 2048;

interface SurfaceMaps {
  map: Texture;
  layers?: Texture;
}

const disposeMaps = (maps: SurfaceMaps): void => {
  maps.map.dispose();
  maps.layers?.dispose();
};

/**
 * Gives every body its base map, starting with the one in focus, and gives only the focused
 * body a detailed map. A 4096-pixel map takes about 43 MB of graphics memory.
 */
export function useSurfaceMaps(materials: Record<BodyId, MeshStandardMaterial>): void {
  // Beside a planet with a spacecraft, the planet gets the detailed map.
  const focus = useUiStore((s) => s.tour?.planet ?? s.focus);
  const width = useUiStore((s) => s.quality.textureWidth);
  const setMessage = useUiStore((s) => s.setMessage);
  const gl = useThree((s) => s.gl);
  const base = useRef(new Map<MappedBody, SurfaceMaps>());

  useEffect(() => {
    let cancelled = false;
    const loaded = base.current;
    const anisotropy = gl.capabilities.getMaxAnisotropy();

    const load = async (id: MappedBody, size: 2048 | 4096): Promise<SurfaceMaps | undefined> => {
      try {
        const [map, layers] = await Promise.all([
          loadMap(id, size, anisotropy),
          id === 'earth' ? loadMap('earth-layers', size, anisotropy) : undefined,
        ]);
        const maps: SurfaceMaps = layers ? { map, layers } : { map };
        if (!cancelled) return maps;
        disposeMaps(maps);
      } catch {
        if (!cancelled) setMessage(`The map of ${BODIES[id].name} could not be loaded.`);
      }
      return undefined;
    };
    const show = (id: MappedBody, { map, layers }: SurfaceMaps) =>
      applyMap(materials[id], map, mapGain(id), layers);

    let detail: SurfaceMaps | undefined;
    const run = async () => {
      const first = isMapped(focus) ? [focus] : [];
      for (const id of [...first, ...MAPPED_BODIES]) {
        if (!loaded.has(id)) {
          const maps = await load(id, BASE_WIDTH);
          if (maps) {
            loaded.set(id, maps);
            show(id, maps);
          }
        }
        if (cancelled) return;
        if (id === focus && !detail && width > BASE_WIDTH) {
          detail = await load(id, width);
          if (detail) show(id, detail);
        }
        if (cancelled) return;
      }
    };
    void run();

    return () => {
      cancelled = true;
      const maps = isMapped(focus) ? loaded.get(focus) : undefined;
      if (detail && maps && isMapped(focus)) {
        show(focus, maps);
        disposeMaps(detail);
      }
    };
  }, [focus, width, materials, gl, setMessage]);

  useEffect(() => {
    const loaded = base.current;
    return () => {
      loaded.forEach(disposeMaps);
      loaded.clear();
    };
  }, []);
}
