import { describe, expect, it } from 'vitest';
import { BODY_IDS } from '../../src/engines/astronomy/bodies';
import {
  anglesTowards,
  MAX_DISTANCE_KM,
  rotateBy,
  updateOrbitCamera,
  zoomBy,
} from '../../src/engines/camera/orbitCamera';
import { AU_KM, createDisplay } from '../../src/engines/coordinates/mapScale';
import { toRenderSpace } from '../../src/engines/coordinates/renderFrame';
import {
  distance,
  dot,
  length,
  normalize,
  subtract,
  type Vec3,
} from '../../src/engines/coordinates/vec3';
import { FrameStats } from '../../src/engines/performance/frameStats';
import {
  advanceTime,
  J2000_JD,
  jdTdbToUtcMs,
  MAX_FRAME_SECONDS,
  SUPPORTED_RANGE_MS,
  ttMinusUtcSeconds,
  utcMsToJdTdb,
} from '../../src/engines/time/time';
import {
  arrivalDistance,
  createSimulation,
  goTo,
  goToBody,
  goToFacing,
  setMap,
  stepSimulation,
} from '../../src/engines/universe/simulation';
import { seededRandom } from '../../src/utilities/seededRandom';
import { testEphemeris } from './testEphemeris';

const DATE = Date.UTC(2026, 0, 1);
const newSimulation = () => createSimulation(testEphemeris, DATE);

describe('time', () => {
  it('applies the leap-second table', () => {
    expect(ttMinusUtcSeconds(Date.UTC(2026, 0, 1))).toBeCloseTo(69.184, 6);
    expect(ttMinusUtcSeconds(Date.UTC(2016, 11, 31, 23, 59, 59))).toBeCloseTo(68.184, 6);
    expect(ttMinusUtcSeconds(Date.UTC(2000, 0, 1))).toBeCloseTo(64.184, 6);
    expect(ttMinusUtcSeconds(Date.UTC(1972, 0, 1))).toBeCloseTo(42.184, 6);
    expect(ttMinusUtcSeconds(Date.UTC(1965, 0, 1))).toBeGreaterThan(33);
    expect(ttMinusUtcSeconds(Date.UTC(1965, 0, 1))).toBeLessThan(40);
  });

  it('converts to Julian Date TDB and back', () => {
    // J2000 is 2000-01-01T11:58:55.816 UTC by definition.
    expect(utcMsToJdTdb(Date.UTC(2000, 0, 1, 11, 58, 55, 816))).toBeCloseTo(J2000_JD, 8);
    for (const ms of [SUPPORTED_RANGE_MS.min, Date.UTC(1971, 5, 1), DATE, SUPPORTED_RANGE_MS.max]) {
      expect(Math.abs(jdTdbToUtcMs(utcMsToJdTdb(ms)) - ms)).toBeLessThan(1);
    }
  });

  it('advances, pauses and limits long frames', () => {
    expect(advanceTime(DATE, 0.1, 3600).utcMs - DATE).toBe(360_000);
    expect(advanceTime(DATE, 0.1, 0).utcMs).toBe(DATE);
    expect(advanceTime(DATE, 60, 1).utcMs - DATE).toBe(MAX_FRAME_SECONDS * 1000);
  });

  it('stops at the supported range', () => {
    expect(advanceTime(SUPPORTED_RANGE_MS.max, 0.1, 86_400)).toEqual({
      utcMs: SUPPORTED_RANGE_MS.max,
      hitLimit: true,
    });
  });
});

describe('camera-relative rendering', () => {
  it('keeps metre detail 1 AU from the Sun after conversion to float32', () => {
    const camera: Vec3 = [AU_KM, 1234.5, -987.6];
    const ship: Vec3 = [camera[0] + 0.05, camera[1] + 0.001, camera[2]];
    const relative = Math.fround(toRenderSpace(ship, camera)[0]);
    expect(Math.abs(relative - 0.05)).toBeLessThan(1e-6);
    // Converting to float32 before subtracting loses the offset entirely.
    expect(Math.fround(ship[0]) - Math.fround(camera[0])).toBe(0);
  });

  it('maps ecliptic north to render up and preserves handedness', () => {
    expect(toRenderSpace([0, 0, 1], [0, 0, 0])[1]).toBe(1);
    expect(toRenderSpace([0, 1, 0], [0, 0, 0])[2]).toBe(-1);
  });
});

describe('map scale', () => {
  const states = testEphemeris.allStates(J2000_JD);

  it('is exactly physical at true scale', () => {
    const display = createDisplay(states, 0);
    for (const id of BODY_IDS) {
      expect(distance(display.positions[id], states[id].position)).toBeLessThan(1e-6);
    }
  });

  it('keeps directions and order, and separates every body', () => {
    const { positions, radii } = createDisplay(states, 1);
    for (const id of BODY_IDS) {
      if (id === 'sun' || id === 'moon') continue;
      const drawn = normalize(positions[id]);
      expect(distance(drawn, normalize(states[id].position))).toBeLessThan(1e-12);
    }
    for (const a of BODY_IDS) {
      for (const b of BODY_IDS) {
        if (a !== b) expect(distance(positions[a], positions[b])).toBeGreaterThan(radii[a] + radii[b]);
      }
    }
  });
});

describe('simulation camera', () => {
  const settle = (sim: ReturnType<typeof newSimulation>) => {
    for (let i = 0; i < 400; i++) stepSimulation(sim, 1 / 60, 0);
  };

  it('limits zoom and pitch', () => {
    const { camera } = newSimulation();
    zoomBy(camera, -100, 6371);
    expect(camera.goalDistanceKm).toBeGreaterThan(6371);
    zoomBy(camera, 100, 6371);
    expect(camera.goalDistanceKm).toBe(MAX_DISTANCE_KM);
    rotateBy(camera, 0, 100);
    expect(camera.goalPitch).toBeLessThan(Math.PI / 2);
  });

  it('starts travel without a jump and arrives at the new body', () => {
    const sim = newSimulation();
    const before = sim.cameraPosition;
    goTo(sim, { focus: 'neptune', distanceKm: arrivalDistance(sim, 'neptune') }, false);
    stepSimulation(sim, 0, 0);
    expect(distance(before, sim.cameraPosition)).toBeLessThan(1e-3);
    settle(sim);
    expect(distance(sim.cameraPosition, sim.states.neptune.position)).toBeCloseTo(
      arrivalDistance(sim, 'neptune'),
      0,
    );
  });

  it('faces a body from the requested side', () => {
    const sim = newSimulation();
    goToFacing(sim, 'earth', 'sun', true);
    stepSimulation(sim, 0, 0);
    const toCamera = normalize(subtract(sim.cameraPosition, sim.states.earth.position));
    const toSun = normalize(subtract(sim.states.sun.position, sim.states.earth.position));
    expect(distance(toCamera, toSun)).toBeLessThan(1e-6);
    expect(anglesTowards([0, 0, 1]).pitch).toBeCloseTo(Math.PI / 2, 9);
  });

  it('arrives on the day side of every planet', () => {
    const sim = newSimulation();
    for (const id of BODY_IDS) {
      if (id === 'sun') continue;
      goToBody(sim, id, true);
      stepSimulation(sim, 0, 0);
      const toCamera = subtract(sim.cameraPosition, sim.states[id].position);
      expect(dot(toCamera, subtract(sim.states.sun.position, sim.states[id].position))).toBeGreaterThan(0);
    }
  });

  it('enters and leaves the map without changing physical state', () => {
    const sim = newSimulation();
    const before = sim.states;
    setMap(sim, true, 'mars', false);
    settle(sim);
    expect(sim.mapBlend).toBe(1);
    expect(sim.states).toEqual(before);
    expect(length(sim.display.positions.neptune)).toBeLessThan(6 * AU_KM);
    setMap(sim, false, 'mars', false);
    settle(sim);
    expect(sim.camera.focus).toBe('mars');
    expect(distance(sim.display.positions.mars, before.mars.position)).toBeLessThan(1e-6);
  });

  it('is frame-rate independent', () => {
    const run = (fps: number) => {
      const { camera } = newSimulation();
      rotateBy(camera, 1, 0.5);
      zoomBy(camera, 2, 6371);
      for (let i = 0; i < fps / 2; i++) updateOrbitCamera(camera, 1 / fps);
      return camera;
    };
    expect(run(30).yaw).toBeCloseTo(run(120).yaw, 9);
    expect(run(30).distanceKm / run(120).distanceKm).toBeCloseTo(1, 9);
  });
});

describe('frame statistics', () => {
  it('summarizes a rolling window', () => {
    const stats = new FrameStats(20);
    for (let i = 0; i < 50; i++) stats.record(100);
    for (let i = 0; i < 18; i++) stats.record(10);
    stats.record(50);
    stats.record(50);
    const summary = stats.summarize();
    expect(summary).toMatchObject({ medianMs: 10, p95Ms: 50, samples: 20 });
    expect(summary.fps).toBeCloseTo(1000 / 14, 6);
  });
});

it('seeded random is reproducible', () => {
  const take = (seed: number) => {
    const random = seededRandom(seed);
    return Array.from({ length: 5 }, random);
  };
  expect(take(7)).toEqual(take(7));
  expect(take(7)).not.toEqual(take(8));
});
