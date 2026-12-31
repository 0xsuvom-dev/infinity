import { describe, expect, it } from 'vitest';
import { bodyPositions } from '../../src/engines/astronomy/ephemeris';
import {
  cameraPosition,
  createOrbitCamera,
  MAX_DISTANCE_KM,
  rotateBy,
  travelTo,
  updateOrbitCamera,
  zoomBy,
} from '../../src/engines/camera/orbitCamera';
import { toRenderSpace } from '../../src/engines/coordinates/renderFrame';
import { distance, type Vec3 } from '../../src/engines/coordinates/vec3';
import { FrameStats } from '../../src/engines/performance/frameStats';
import {
  advanceTime,
  J2000_JD,
  MAX_FRAME_SECONDS,
  SUPPORTED_RANGE_MS,
  utcMsToJdTdb,
} from '../../src/engines/time/time';
import { seededRandom } from '../../src/utilities/seededRandom';

describe('time', () => {
  it('converts UTC to Julian Date TDB', () => {
    // 2024-01-01T00:00:00 UTC is JD 2460310.5 UTC, plus 69.184 s.
    expect(utcMsToJdTdb(Date.UTC(2024, 0, 1))).toBeCloseTo(2_460_310.5 + 69.184 / 86_400, 8);
    expect(utcMsToJdTdb(Date.UTC(2000, 0, 1, 12))).toBeCloseTo(J2000_JD, 2);
  });

  it('advances, pauses and limits long frames', () => {
    const start = Date.UTC(2026, 0, 1);
    expect(advanceTime(start, 0.1, 3600).utcMs - start).toBe(360_000);
    expect(advanceTime(start, 0.1, 0).utcMs).toBe(start);
    expect(advanceTime(start, 60, 1).utcMs - start).toBe(MAX_FRAME_SECONDS * 1000);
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
    const camera: Vec3 = [149_597_870.7, 1234.5, -987.6];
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

describe('orbit camera', () => {
  const positions = bodyPositions(J2000_JD);

  it('limits zoom and pitch', () => {
    const camera = createOrbitCamera('earth', 0, 0);
    zoomBy(camera, -100);
    expect(camera.goalDistanceKm).toBeGreaterThan(6371);
    zoomBy(camera, 100);
    expect(camera.goalDistanceKm).toBe(MAX_DISTANCE_KM);
    rotateBy(camera, 0, 100);
    expect(camera.goalPitch).toBeLessThan(Math.PI / 2);
  });

  it('starts travel without a jump and arrives at the new body', () => {
    const camera = createOrbitCamera('earth', 0.4, 0.2);
    const before = cameraPosition(camera, positions);
    travelTo(camera, 'moon', positions, false);
    expect(distance(before, cameraPosition(camera, positions))).toBeLessThan(1e-6);
    for (let i = 0; i < 300; i++) updateOrbitCamera(camera, 1 / 60);
    expect(distance(cameraPosition(camera, positions), positions.moon)).toBeCloseTo(1737.4 * 4.5, 1);
  });

  it('is frame-rate independent', () => {
    const run = (fps: number) => {
      const camera = createOrbitCamera('earth', 0, 0);
      rotateBy(camera, 1, 0.5);
      zoomBy(camera, 2);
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
