import { useFrame, useThree } from '@react-three/fiber';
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
import { distance, length, ZERO } from '../coordinates/vec3';
import { createJourney, stepJourney } from '../universe/journey';
import {
  goToBody,
  simulation,
  stateOf,
  stepMission,
  stepMoonTrip,
  stepSimulation,
  telescopeLostSun,
  turnCamera,
} from '../universe/simulation';
import { createAtmosphereMaterial, shellRadius } from './atmosphere';
import { Bloom } from './Bloom';
import { adaptExposure, craftSunlight, exposureFor, sunDiscLevel, sunlightLevel } from './exposure';
import { aimCamera, FlightView } from './flightView';
import { updateLabels } from './labels';
import { MissionPath } from './MissionPath';
import { Orbits } from './Orbits';
import { createRingGeometry, createRingMaterial, createRingTexture } from './rings';
import { Starfield } from './Starfield';
import { createSunlightUniforms, SUN_IRRADIANCE } from './sunlight';
import { createVoyager } from './spacecraft';
import { SunView } from './sunView';
import { createSurfaceMaterial, sunlightOf } from './surfaceMaterial';
import { TripView } from './tripView';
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
/** Brighter fill during missions, so that a pilot can see the ground at night. */
const FLIGHT_FILL = 0.05;
const BRIEFING_SHIFT = 0.17;
/** Radians. */
const BOOST_SHAKE = 0.004;
const HIT_SHAKE = 0.035;
const CRASH_SHAKE = 0.05;

export function SolarScene() {
  const meshes = useRef(new Map<BodyId, Mesh>());
  const light = useRef<PointLight>(null);
  const shift = useRef(useUiStore.getState().screen === 'start' ? START_SHIFT : 0);
  const lower = useRef(0);
  const exposure = useRef<number | undefined>(undefined);
  const flying = useUiStore((s) => s.flight !== null || s.trip !== null);
  const steps = useUiStore((s) => s.quality.atmosphereSteps);

  const sphere = useMemo(() => new SphereGeometry(1, 192, 96), []);
  const ringGeometry = useMemo(() => createRingGeometry(), []);
  const ringMap = useMemo(() => createRingTexture(), []);
  const renderer = useThree((s) => s.gl);
  const voyager = useMemo(
    () => createVoyager(renderer, () => useUiStore.getState().setMessage('The picture of Voyager 2 could not be loaded.')),
    [renderer],
  );
  const flight = useMemo(() => new FlightView(), []);
  const tripView = useMemo(() => new TripView(), []);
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
      for (const resource of [sphere, ringGeometry, ringMap, sun, ringMaterial, voyager, flight, tripView]) resource.dispose();
      for (const id of BODY_IDS) surfaces[id].dispose();
    },
    [sphere, ringGeometry, ringMap, sun, ringMaterial, voyager, flight, tripView, surfaces],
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
    const calm = prefersReducedMotion();
    const { pilot, trip } = simulation;
    // Slow frames slow the game down instead of making the ship jump.
    if (pilot) stepMission(simulation, pilot, Math.min(delta, 0.1), calm);
    else if (trip) stepMoonTrip(simulation, trip, Math.min(delta, 0.1), calm);
    else if (stepSimulation(simulation, delta, currentRate(ui))) ui.stopAtTimeLimit();
    if (atStart && !journey.start && !prefersReducedMotion()) {
      turnCamera(START_TURN_RATE * Math.min(delta, 0.1), 0);
    }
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
    voyager.place(craft && trueScale && !pilot
      ? {
          position: toRenderSpace(craft.position, cameraPosition),
          // The antenna points at Earth. The roll around that line is arbitrary.
          towardsEarth: toRenderSpace(states.earth.position, craft.position),
          sunlight: craftSunlight(length(craft.position), exposure.current),
        }
      : undefined);
    light.current?.position.set(...toRenderSpace(display.positions.sun, cameraPosition));

    const view = camera as PerspectiveCamera;
    const place = states[focus === 'voyager-2' ? 'earth' : focus].position;
    flight.update(
      pilot, place, states.sun.position, cameraPosition,
      craftSunlight(Math.max(distance(place, states.sun.position), 1), exposure.current),
      gl, pilot?.running === false && ui.flight?.stage === 'paused' ? 0 : Math.min(delta, 0.1), calm,
      ui.progress.paint,
    );
    tripView.update(
      trip, states.earth.position, cameraPosition,
      craftSunlight(length(states.earth.position), exposure.current), gl, Math.min(delta, 0.1), calm, ui.progress.paint,
    );
    // The camera never leaves the render origin; only its orientation changes.
    if (pilot) {
      const lost = pilot.flight.phase === 'lost';
      const shake = calm || !(pilot.running || pilot.replay) ? 0 : lost ? CRASH_SHAKE * Math.exp(-4 * pilot.ended) : (pilot.flight.boosting ? BOOST_SHAKE : 0) + HIT_SHAKE * pilot.jolt;
      aimCamera(view, pilot, shake);
    } else {
      const [x, y, z] = toRenderSpace(ZERO, viewOffset(simulation.camera));
      camera.position.set(0, 0, 0);
      camera.lookAt(x, y, z);
      camera.updateMatrixWorld();
    }
    // The start screen puts Earth to the right of the title, then it glides to the middle.
    const shiftGoal = atStart ? START_SHIFT : ui.screen === 'flight' && ui.flight?.stage !== 'flying' && !pilot?.replay && ui.trip?.stage !== 'flying' ? BRIEFING_SHIFT : 0;
    const ease = prefersReducedMotion() ? 1 : 1 - Math.exp(-delta / SHIFT_SECONDS);
    shift.current += (shiftGoal - shift.current) * ease;
    if (Math.abs(shift.current - shiftGoal) < 1e-4) shift.current = shiftGoal;
    // The sequence sets this directly while it runs. Afterwards it eases back to the middle.
    if (atStart) lower.current = simulation.journey.lower;
    else lower.current *= 1 - ease;
    const { width, height } = size;
    view.zoom = pilot ? pilot.zoom : simulation.camera.magnification;
    view.setViewOffset(width, height, -shift.current * width, -lower.current * height, width, height);
    if (pilot) flight.mark(pilot, place, cameraPosition, view);
    if (trip) tripView.mark(trip, states.earth.position, cameraPosition, view, simulation.tripMarks);
    updateLabels(simulation, view, size.width, size.height, atStart ? 'start' : ui.panel === null ? 'clear' : 'panel');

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
      <ambientLight intensity={flying ? FLIGHT_FILL : 0.012} />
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
      <primitive object={flight.group} />
      <primitive object={tripView.group} />
      <Orbits />
      <MissionPath />
      <Bloom />
    </>
  );
}
