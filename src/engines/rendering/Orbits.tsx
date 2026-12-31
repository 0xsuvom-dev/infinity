import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BufferAttribute, BufferGeometry, Color, type LineSegments } from 'three';
import { useUiStore } from '../../stores/uiStore';
import { BODIES, BODY_IDS } from '../astronomy/bodies';
import { writeOsculatingOrbit } from '../astronomy/orbits';
import { smoothstep } from '../camera/orbitCamera';
import { heliocentricFactor, moonFactor } from '../coordinates/mapScale';
import { distance } from '../coordinates/vec3';
import { showsPaths, simulation } from '../universe/simulation';

const POINTS = 256;
const ORBITING = BODY_IDS.filter((id) => id !== 'sun');
const LINE_ALPHA = 0.5;
/** Lines fade out within this range of distances (in body radii), so they never cut a close-up. */
const FADE_START = 60;
const FADE_END = 12;

/** Osculating two-body orbits for the current instant, in one draw call. */
export function Orbits() {
  const lines = useRef<LineSegments>(null);
  const showOrbits = useUiStore((s) => s.showOrbits && s.screen === 'explore');

  const geometry = useMemo(() => {
    const vertices = ORBITING.length * POINTS * 2;
    const result = new BufferGeometry();
    const colors = new Float32Array(vertices * 4);
    ORBITING.forEach((id, body) => {
      const { r, g, b } = new Color(BODIES[id].color);
      for (let i = 0; i < POINTS * 2; i++) colors.set([r, g, b, 1], (body * POINTS * 2 + i) * 4);
    });
    result.setAttribute('position', new BufferAttribute(new Float32Array(vertices * 3), 3));
    result.setAttribute('color', new BufferAttribute(colors, 4));
    return result;
  }, []);
  const orbit = useMemo(() => new Float64Array(POINTS * 3), []);

  // SolarScene's callback has priority -1, so the simulation has already advanced.
  useFrame(() => {
    if (!lines.current) return;
    lines.current.visible = showOrbits || showsPaths(simulation);
    if (!lines.current.visible) return;
    const target = lines.current.geometry;
    const position = target.getAttribute('position') as BufferAttribute;
    const color = target.getAttribute('color') as BufferAttribute;
    const vertices = position.array as Float32Array;
    const colors = color.array as Float32Array;
    const { states, display, cameraPosition, mapBlend } = simulation;
    const blend = smoothstep(mapBlend);
    const [cx, cy, cz] = cameraPosition;
    let v = 0;

    for (const id of ORBITING) {
      const isMoon = id === 'moon';
      const { position: p, velocity: u } = states[id];
      const { position: ep, velocity: eu } = states.earth;
      const closed = writeOsculatingOrbit(
        orbit,
        isMoon
          ? {
              position: [p[0] - ep[0], p[1] - ep[1], p[2] - ep[2]],
              velocity: [u[0] - eu[0], u[1] - eu[1], u[2] - eu[2]],
            }
          : states[id],
        BODIES[isMoon ? 'earth' : 'sun'].gmKm3S2 + BODIES[id].gmKm3S2,
      );
      const radii = distance(display.positions[id], cameraPosition) / display.radii[id];
      const visibility = Math.min(Math.max((radii - FADE_END) / (FADE_START - FADE_END), 0), 1);
      const alpha = closed ? LINE_ALPHA * visibility : 0;
      const center = isMoon ? display.positions.earth : display.positions.sun;

      for (let i = 0; i < POINTS; i++) {
        for (const k of [i, (i + 1) % POINTS]) {
          const x = orbit[k * 3] ?? 0;
          const y = orbit[k * 3 + 1] ?? 0;
          const z = orbit[k * 3 + 2] ?? 0;
          const factor = isMoon ? moonFactor(blend) : heliocentricFactor(Math.hypot(x, y, z), blend);
          // Same axis change as toRenderSpace, written without allocating.
          vertices[v * 3] = center[0] + x * factor - cx;
          vertices[v * 3 + 1] = center[2] + z * factor - cz;
          vertices[v * 3 + 2] = -(center[1] + y * factor - cy);
          colors[v * 4 + 3] = alpha;
          v++;
        }
      }
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
  });

  return (
    <lineSegments ref={lines} geometry={geometry} frustumCulled={false}>
      <lineBasicMaterial vertexColors transparent depthWrite={false} toneMapped={false} />
    </lineSegments>
  );
}
