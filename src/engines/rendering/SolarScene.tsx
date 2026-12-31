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
import { currentRate, prefersReducedMotion, useUiStore } from '../../stores/uiStore';
import { BODIES, BODY_IDS, mapBodies, type BodyId } from '../astronomy/bodies';
import { orientation } from '../astronomy/orientation';
import { smoothstep, viewOffset } from '../camera/orbitCamera';
import { toRenderSpace } from '../coordinates/renderFrame';
import { length, ZERO } from '../coordinates/vec3';
import { createJourney, stepJourney } from '../universe/journey';
import {
  goToBody,
  simulation,
  stateOf,
  stepSimulation,
  telescopeLostSun,
  turnCamera,
} from '../universe/simulation';
import { createAtmosphereMaterial, shellRadius } from './atmosphere';
import { Bloom } from './Bloom';
import { adaptExposure, craftSunlight, exposureFor, sunDiscLevel, sunlightLevel } from './exposure';
import { updateLabels } from './labels';
import { MissionPath } from './MissionPath';
import { Orbits } from './Orbits';
import { createRingGeometry, createRingMaterial, createRingTexture } from './rings';
import { Starfield } from './Starfield';
import { createSunlightUniforms, SUN_IRRADIANCE } from './sunlight';
import { createVoyager } from './spacecraft';
import { SunView } from './sunView';
import { createSurfaceMaterial, sunlightOf } from './surfaceMaterial';
import { useSurfaceMaps } from './useSurfaceMaps';

/** Only Earth and the Moon can shadow each other here; the giants' moons are not modelled yet. */
const OCCLUDERS: Partial<Record<BodyId, BodyId>> = { earth: 'moon', moon: 'earth' };

/** At faster rates a flare would be a single flash, and several a second can harm people. */
const FASTEST_FLARE_RATE = 3600;

const axisX = new Vector3();
const axisY = new Vector3();
const axisZ = new Vector3();
const basis = new Matrix4();
const inverse = new Quaternion();

/** Radians per second. */
const START_TURN_RATE = 0.012;
/** Fraction of the width. */
const START_SHIFT = 0.2;
const SHIFT_SECONDS = 0.5;

export function SolarScene() {
  const meshes = useRef(new Map<BodyId, Mesh>());
  const light = useRef<PointLight>(null);
  const shift = useRef(useUiStore.getState().screen === 'start' ? START_SHIFT : 0);
  const lower = useRef(0);
  const exposure = useRef<number | undefined>(undefined);
  const steps = useUiStore((s) => s.quality.atmosphereSteps);

  const sphere = useMemo(() => new SphereGeometry(1, 192, 96), []);
  const ringGeometry = useMemo(() => createRingGeometry(), []);
  const ringMap = useMemo(() => createRingTexture(), []);
  const voyager = useMemo(() => createVoyager(), []);
  const sunlight = useMemo(() => mapBodies(() => createSunlightUniforms()), []);
  const sun = useMemo(() => new SunView(sphere), [sphere]);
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
      for (const resource of [sphere, ringGeometry, ringMap, sun, ringMaterial, voyager]) resource.dispose();
      for (const id of BODY_IDS) surfaces[id].dispose();
    },
    [sphere, ringGeometry, ringMap, sun, ringMaterial, voyager, surfaces],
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
    const atStart = ui.screen === 'start';
    const { journey } = simulation;
    if (atStart && !journey.start && !prefersReducedMotion()) {
      turnCamera(START_TURN_RATE * Math.min(delta, 0.1), 0);
    }
    if (stepSimulation(simulation, delta, currentRate(ui))) ui.stopAtTimeLimit();
    if (atStart) stepJourney(simulation, Math.min(delta, 0.1), prefersReducedMotion());
    else if (journey.start) simulation.journey = createJourney();
    ui.followTour();
    if (telescopeLostSun(simulation)) {
      goToBody(simulation, simulation.camera.focus, prefersReducedMotion());
    }
    const { display, states, cameraPosition, jdTdb } = simulation;
    const trueScale = simulation.mapBlend === 0;
    const mapBlend = smoothstep(simulation.mapBlend);
    const { focus } = simulation.camera;
    // A telescope view looks into the Sun, so it is exposed for the Sun.
    const metered = simulation.camera.goalMagnification > 1 ? 'sun' : focus;
    const goal = exposureFor(metered, length(stateOf(simulation, focus).position));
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
        sun.update(
          sunDiscLevel(exposure.current, mapBlend),
          simulation.solar,
          simulation.utcMs,
          prefersReducedMotion() ? 0 : Math.min(delta, 0.1),
          currentRate(ui) <= FASTEST_FLARE_RATE,
        );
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
    const { craft } = simulation;
    voyager.place(craft && trueScale
      ? {
          position: toRenderSpace(craft.position, cameraPosition),
          // The antenna points at Earth. The roll around that line is arbitrary.
          towardsEarth: toRenderSpace(states.earth.position, craft.position),
          sunlight: craftSunlight(length(craft.position), exposure.current),
        }
      : undefined);
    light.current?.position.set(...toRenderSpace(display.positions.sun, cameraPosition));

    // The camera never leaves the render origin; only its orientation changes.
    const [x, y, z] = toRenderSpace(ZERO, viewOffset(simulation.camera));
    camera.position.set(0, 0, 0);
    camera.lookAt(x, y, z);
    camera.updateMatrixWorld();
    // The start screen puts Earth to the right of the title, then it glides to the middle.
    const shiftGoal = atStart ? START_SHIFT : 0;
    const ease = prefersReducedMotion() ? 1 : 1 - Math.exp(-delta / SHIFT_SECONDS);
    shift.current += (shiftGoal - shift.current) * ease;
    if (Math.abs(shift.current - shiftGoal) < 1e-4) shift.current = shiftGoal;
    // The sequence sets this directly while it runs. Afterwards it eases back to the middle.
    if (atStart) lower.current = simulation.journey.lower;
    else lower.current *= 1 - ease;
    const { width, height } = size;
    (camera as PerspectiveCamera).zoom = simulation.camera.magnification;
    (camera as PerspectiveCamera).setViewOffset(width, height, -shift.current * width, -lower.current * height, width, height);
    updateLabels(simulation, camera as PerspectiveCamera, size.width, size.height, atStart ? 'start' : ui.panel === null ? 'clear' : 'panel');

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
            material={id === 'sun' ? sun.material : surfaces[id]}
            ref={(mesh) => {
              if (!mesh) return;
              const map = meshes.current;
              map.set(id, mesh);
              return () => void map.delete(id);
            }}
          >
            {atmosphere && <mesh geometry={sphere} material={atmosphere} scale={shellRadius(id)} />}
            {id === 'sun' && <primitive object={sun.parts} />}
            {id === 'saturn' && <mesh geometry={ringGeometry} material={ringMaterial} />}
          </mesh>
        );
      })}
      <primitive object={voyager.group} />
      <Orbits />
      <MissionPath />
      <Bloom />
    </>
  );
}
