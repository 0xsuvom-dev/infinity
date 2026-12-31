import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  Matrix4,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Mesh,
  type PerspectiveCamera,
  type PointLight,
} from 'three';
import { currentRate, useUiStore } from '../../stores/uiStore';
import { BODIES, BODY_IDS, mapBodies, type BodyId } from '../astronomy/bodies';
import { orientation } from '../astronomy/orientation';
import { smoothstep, viewOffset } from '../camera/orbitCamera';
import { toRenderSpace } from '../coordinates/renderFrame';
import { length, ZERO } from '../coordinates/vec3';
import { simulation, stepSimulation } from '../universe/simulation';
import { createAtmosphereMaterial, shellRadius } from './atmosphere';
import { Bloom } from './Bloom';
import { adaptExposure, exposureFor, sunDiscLevel, sunlightLevel } from './exposure';
import { updateLabels } from './labels';
import { Orbits } from './Orbits';
import { createRingGeometry, createRingMaterial, createRingTexture } from './rings';
import { Starfield } from './Starfield';
import { createSunlightUniforms, SUN_IRRADIANCE } from './sunlight';
import { createSunMaterial } from './sunMaterial';
import { createSurfaceMaterial, sunlightOf } from './surfaceMaterial';
import { useSurfaceMaps } from './useSurfaceMaps';

/** Only Earth and the Moon can shadow each other here; the giants' moons are not modelled yet. */
const OCCLUDERS: Partial<Record<BodyId, BodyId>> = { earth: 'moon', moon: 'earth' };

const axisX = new Vector3();
const axisY = new Vector3();
const axisZ = new Vector3();
const basis = new Matrix4();
const inverse = new Quaternion();

export function SolarScene() {
  const meshes = useRef(new Map<BodyId, Mesh>());
  const light = useRef<PointLight>(null);
  const exposure = useRef<number | undefined>(undefined);
  const steps = useUiStore((s) => s.quality.atmosphereSteps);

  const sphere = useMemo(() => new SphereGeometry(1, 192, 96), []);
  const ringGeometry = useMemo(() => createRingGeometry(), []);
  const ringMap = useMemo(() => createRingTexture(), []);
  const sunlight = useMemo(() => mapBodies(() => createSunlightUniforms()), []);
  const sunMaterial = useMemo(() => createSunMaterial(), []);
  const surfaces = useMemo(
    () => mapBodies((id) => createSurfaceMaterial(id, sunlight[id], id === 'saturn' ? ringMap : undefined)),
    [sunlight, ringMap],
  );
  const ringMaterial = useMemo(() => createRingMaterial(sunlight.saturn, ringMap), [sunlight, ringMap]);
  const atmospheres = useMemo(
    () => mapBodies((id) => (steps > 0 ? createAtmosphereMaterial(id, sunlight[id], steps) : undefined)),
    [sunlight, steps],
  );
  useSurfaceMaps(surfaces);

  useEffect(
    () => () => {
      for (const resource of [sphere, ringGeometry, ringMap, sunMaterial, ringMaterial]) resource.dispose();
      for (const id of BODY_IDS) surfaces[id].dispose();
    },
    [sphere, ringGeometry, ringMap, sunMaterial, ringMaterial, surfaces],
  );
  useEffect(
    () => () => {
      for (const id of BODY_IDS) atmospheres[id]?.dispose();
    },
    [atmospheres],
  );

  // One callback owns the frame, so simulation, camera and labels never disagree.
  useFrame(({ camera, gl, size }, delta) => {
    const ui = useUiStore.getState();
    if (stepSimulation(simulation, delta, currentRate(ui))) ui.stopAtTimeLimit();
    const { display, states, cameraPosition, jdTdb } = simulation;
    const trueScale = simulation.mapBlend === 0;
    const mapBlend = smoothstep(simulation.mapBlend);
    const { focus } = simulation.camera;
    const goal = exposureFor(focus, length(states[focus].position));
    exposure.current = adaptExposure(exposure.current ?? goal, goal, delta);

    for (const [id, mesh] of meshes.current) {
      mesh.position.set(...toRenderSpace(display.positions[id], cameraPosition));
      const { polarRatio } = BODIES[id];
      // Equatorial radius that keeps the volumetric mean equal to the display radius.
      const equatorial = display.radii[id] / Math.cbrt(polarRatio);
      mesh.scale.set(equatorial, equatorial * polarRatio, equatorial);
      // Mesh axes: x through longitude 0, y through the north pole. This matches the maps.
      const { pole, primeMeridian } = orientation(id, jdTdb);
      axisX.set(...toRenderSpace(primeMeridian, ZERO));
      axisY.set(...toRenderSpace(pole, ZERO));
      axisZ.crossVectors(axisX, axisY);
      mesh.quaternion.setFromRotationMatrix(basis.makeBasis(axisX, axisY, axisZ));
      if (id === 'sun') {
        const material = mesh.material as typeof sunMaterial;
        const { level } = material.uniforms;
        if (level) level.value = sunDiscLevel(exposure.current, mapBlend);
        continue;
      }

      const uniforms = sunlightOf(mesh.material);
      if (!uniforms) continue;
      const center = states[id].position;
      const occluder = OCCLUDERS[id];
      uniforms.sunlight.value = sunlightLevel(id, length(center), exposure.current, mapBlend);
      uniforms.sunRadius.value = BODIES.sun.radiusKm;
      uniforms.sunOffset.value.set(...toRenderSpace(states.sun.position, center));
      uniforms.occluderRadius.value = occluder && trueScale ? BODIES[occluder].radiusKm : 0;
      if (occluder) {
        uniforms.occluderOffset.value.set(...toRenderSpace(states[occluder].position, center));
      }
      const sunLocal = uniforms.sunLocal.value.copy(uniforms.sunOffset.value).normalize();
      sunLocal.applyQuaternion(inverse.copy(mesh.quaternion).invert());
      uniforms.sunElevation.value = sunLocal.y;
      sunLocal.y /= polarRatio;
    }
    light.current?.position.set(...toRenderSpace(display.positions.sun, cameraPosition));

    // The camera never leaves the render origin; only its orientation changes.
    const [x, y, z] = toRenderSpace(ZERO, viewOffset(simulation.camera));
    camera.position.set(0, 0, 0);
    camera.lookAt(x, y, z);
    camera.updateMatrixWorld();
    updateLabels(simulation, camera as PerspectiveCamera, size.width, size.height);

    simulation.frameStats.record(delta * 1000);
    // Counters of the previous frame, summed over the scene and every effect pass.
    simulation.drawCalls = gl.info.render.calls;
    simulation.triangles = gl.info.render.triangles;
    gl.info.reset();
    // Priority -1 runs this before children such as Orbits, whose effects register first.
  }, -1);

  return (
    <>
      <color attach="background" args={['#020304']} />
      <Starfield />
      {/* decay 0: each body's `sunlight` uniform applies distance and exposure instead. */}
      <pointLight ref={light} intensity={SUN_IRRADIANCE} decay={0} color="#fffaf4" />
      {/* Faint fill, so a night side can still be told from empty space. Not physical. */}
      <ambientLight intensity={0.012} />
      {BODY_IDS.map((id) => {
        const atmosphere = atmospheres[id];
        return (
          <mesh
            key={id}
            geometry={sphere}
            material={id === 'sun' ? sunMaterial : surfaces[id]}
            ref={(mesh) => {
              if (!mesh) return;
              const map = meshes.current;
              map.set(id, mesh);
              return () => void map.delete(id);
            }}
          >
            {atmosphere && <mesh geometry={sphere} material={atmosphere} scale={shellRadius(id)} />}
            {id === 'saturn' && <mesh geometry={ringGeometry} material={ringMaterial} />}
          </mesh>
        );
      })}
      <Orbits />
      <Bloom />
    </>
  );
}
