import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  MeshBasicMaterial,
  SphereGeometry,
  Vector3,
  type Mesh,
  type PerspectiveCamera,
  type PointLight,
} from 'three';
import { currentRate, useUiStore } from '../../stores/uiStore';
import { BODIES, BODY_IDS, mapBodies, type BodyId } from '../astronomy/bodies';
import { northPole } from '../astronomy/orientation';
import { viewOffset } from '../camera/orbitCamera';
import { toRenderSpace } from '../coordinates/renderFrame';
import { ZERO } from '../coordinates/vec3';
import { simulation, stepSimulation } from '../universe/simulation';
import { createEclipseMaterial, eclipseUniforms } from './eclipseMaterial';
import { updateLabels } from './labels';
import { Orbits } from './Orbits';
import { Starfield } from './Starfield';

/** Only Earth and the Moon can shadow each other here; the giants' moons are not modelled yet. */
const OCCLUDERS: Partial<Record<BodyId, BodyId>> = { earth: 'moon', moon: 'earth' };

const sphereNorth = new Vector3(0, 1, 0);
const pole = new Vector3();

export function SolarScene() {
  const meshes = useRef(new Map<BodyId, Mesh>());
  const sunlight = useRef<PointLight>(null);
  const geometry = useMemo(() => new SphereGeometry(1, 128, 64), []);
  const sunMaterial = useMemo(
    () => new MeshBasicMaterial({ color: BODIES.sun.placeholderColor, toneMapped: false }),
    [],
  );
  const lit = useMemo(() => mapBodies((id) => createEclipseMaterial(BODIES[id].placeholderColor, id === 'moon')), []);

  useEffect(
    () => () => {
      geometry.dispose();
      sunMaterial.dispose();
      for (const id of BODY_IDS) lit[id].dispose();
    },
    [geometry, sunMaterial, lit],
  );

  // One callback owns the frame, so simulation, camera and labels never disagree.
  useFrame(({ camera, gl, size }, delta) => {
    const ui = useUiStore.getState();
    if (stepSimulation(simulation, delta, currentRate(ui))) ui.stopAtTimeLimit();
    const { display, states, cameraPosition, jdTdb } = simulation;
    const trueScale = simulation.mapBlend === 0;

    for (const [id, mesh] of meshes.current) {
      mesh.position.set(...toRenderSpace(display.positions[id], cameraPosition));
      const radius = display.radii[id];
      const { polarRatio } = BODIES[id];
      // Equatorial radius that keeps the volumetric mean equal to `radius`.
      const equatorial = radius / Math.cbrt(polarRatio);
      mesh.scale.set(equatorial, equatorial * polarRatio, equatorial);
      pole.set(...toRenderSpace(northPole(id, jdTdb), ZERO));
      mesh.quaternion.setFromUnitVectors(sphereNorth, pole);

      const occluder = OCCLUDERS[id];
      const uniforms = eclipseUniforms(mesh.material);
      if (!uniforms) continue;
      uniforms.occluderRadius.value = occluder && trueScale ? BODIES[occluder].radiusKm : 0;
      if (occluder) {
        const center = states[id].position;
        uniforms.sunRadius.value = BODIES.sun.radiusKm;
        uniforms.sunOffset.value.set(...toRenderSpace(states.sun.position, center));
        uniforms.occluderOffset.value.set(...toRenderSpace(states[occluder].position, center));
      }
    }
    sunlight.current?.position.set(...toRenderSpace(display.positions.sun, cameraPosition));

    // The camera never leaves the render origin; only its orientation changes.
    const [x, y, z] = toRenderSpace(ZERO, viewOffset(simulation.camera));
    camera.position.set(0, 0, 0);
    camera.lookAt(x, y, z);
    camera.updateMatrixWorld();
    updateLabels(simulation, camera as PerspectiveCamera, size.width, size.height);

    simulation.frameStats.record(delta * 1000);
    // Counters from the previously rendered frame.
    simulation.drawCalls = gl.info.render.calls;
    simulation.triangles = gl.info.render.triangles;
    // Priority -1 runs this before children such as Orbits, whose effects register first.
  }, -1);

  return (
    <>
      <color attach="background" args={['#020304']} />
      <Starfield />
      {/* decay 0: exposure is constant with distance. Inverse-square light needs HDR exposure (Phase 2). */}
      <pointLight ref={sunlight} intensity={3.2} decay={0} color="#fff8ee" />
      <ambientLight intensity={0.03} />
      {BODY_IDS.map((id) => (
        <mesh
          key={id}
          geometry={geometry}
          material={id === 'sun' ? sunMaterial : lit[id]}
          ref={(mesh) => {
            if (!mesh) return;
            const map = meshes.current;
            map.set(id, mesh);
            return () => void map.delete(id);
          }}
        />
      ))}
      <Orbits />
    </>
  );
}
