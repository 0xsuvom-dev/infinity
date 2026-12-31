import { useMemo } from 'react';
import { seededRandom } from '../../utilities/seededRandom';

const STAR_COUNT = 5000;
const STAR_SPHERE_KM = 5e10;
const SEED = 20_261_231;

/** Decorative, procedurally placed stars. The HUD labels them as not real. */
function createStars(): { positions: Float32Array; colors: Float32Array } {
  const random = seededRandom(SEED);
  const positions = new Float32Array(STAR_COUNT * 3);
  const colors = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const z = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const ring = Math.sqrt(1 - z * z);
    positions.set(
      [ring * Math.cos(angle), z, ring * Math.sin(angle)].map((v) => v * STAR_SPHERE_KM),
      i * 3,
    );
    // Many faint stars, few bright ones.
    const brightness = 0.08 + 0.92 * Math.pow(random(), 6);
    const warmth = random() * 0.25;
    colors.set([brightness, brightness * (1 - warmth / 2), brightness * (1 - warmth)], i * 3);
  }
  return { positions, colors };
}

export function Starfield() {
  const { positions, colors } = useMemo(() => createStars(), []);
  // The camera stays at the render origin, so the sphere never needs to move.
  return (
    <points frustumCulled={false} renderOrder={-1}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial size={1.6} sizeAttenuation={false} vertexColors depthWrite={false} />
    </points>
  );
}
