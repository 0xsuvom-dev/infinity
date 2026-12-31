import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { Vector2 } from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { useUiStore } from '../../stores/uiStore';

const STRENGTH = 0.35;
const RADIUS = 0.55;
/** Above any sunlit surface, so only the Sun and glints on water glow. */
const THRESHOLD = 2.2;

/** Glare around light too bright for the display. */
export function Bloom() {
  const enabled = useUiStore((s) => s.quality.bloom);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    if (!enabled) return;
    const pass = new UnrealBloomPass(new Vector2(1, 1), STRENGTH, RADIUS, THRESHOLD);
    gl.setEffects([pass]);
    return () => {
      gl.setEffects([]);
      pass.dispose();
    };
  }, [enabled, gl]);
  return null;
}
