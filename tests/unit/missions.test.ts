import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODIES, type BodyId } from '../../src/engines/astronomy/bodies';
import { add, distance, dot, length, normalize, scale, ZERO, type Vec3 } from '../../src/engines/coordinates/vec3';
import { CRAFT_ID } from '../../src/engines/missions/craft';
import { TOUR_END_MS, TOUR_START_MS, tourRate, tourShot } from '../../src/engines/missions/tour';
import { Trajectory, trajectoryManifests, type Segment } from '../../src/engines/missions/trajectory';
import { MOMENTS, viewTime } from '../../src/engines/missions/voyager2';
import { SUPPORTED_RANGE_MS, utcMsToJdTdb } from '../../src/engines/time/time';
import { chaseCraft, createSimulation, setTime, stateOf } from '../../src/engines/universe/simulation';
import { encodeView, parseView, type View } from '../../src/engines/universe/viewLink';
import fixture from '../fixtures/voyager.json';
import { testEphemeris } from './testEphemeris';

const manifest = trajectoryManifests[CRAFT_ID];
const file = readFileSync(`public/${manifest.file}`);
const path = new Trajectory(
  new Float64Array(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)),
  manifest,
);
const vec = (v: readonly number[]) => v as unknown as Vec3;
const flybys = MOMENTS.flatMap((m) => (m.planet && m.planet !== 'earth' ? [{ ...m, planet: m.planet }] : []));
const segmentAt = (jd: number): Segment => {
  const segment = path.segmentAt(jd);
  if (!segment) throw new Error(`No path at ${jd}`);
  return segment;
};

describe('Voyager 2 trajectory', () => {
  it('matches its manifest', () => {
    expect(createHash('sha256').update(file).digest('hex')).toBe(manifest.sha256);
    expect(file.length).toBeLessThan(500_000);
    expect(() => new Trajectory(new Float64Array(7), manifest)).toThrow('bytes');
  });

  it.each(fixture.heliocentric)('matches Horizons between planets at $jdTdb', (row) => {
    const segment = segmentAt(row.jdTdb);
    expect(segment.center).toBe('sun');
    const state = path.relative(segment, row.jdTdb);
    const range = length(vec(row.positionKm));
    expect(distance(state.position, vec(row.positionKm))).toBeLessThan(2e-6 * range + 5);
    expect(distance(state.velocity, vec(row.velocityKmS))).toBeLessThan(0.002);
  });

  it.each(Object.entries(fixture.flybys))('matches Horizons at %s', (planet, rows) => {
    for (const row of rows) {
      const segment = segmentAt(row.jdTdb);
      expect(segment.center).toBe(planet);
      const state = path.relative(segment, row.jdTdb);
      expect(distance(state.position, vec(row.positionKm))).toBeLessThan(5);
      expect(distance(state.velocity, vec(row.velocityKmS))).toBeLessThan(0.005);
    }
  });

  it('continues smoothly from one centre to the next', () => {
    const states = (jd: number) => (id: BodyId) => testEphemeris.state(id, jd);
    const { segments } = manifest;
    segments.forEach((segment, i) => {
      const before = segments[i - 1];
      if (!before) return;
      const jd = path.span(segment).start;
      expect(path.span(before).end).toBeGreaterThanOrEqual(jd);
      const sum = add(testEphemeris.state(before.center, jd).position, path.relative(before, jd).position);
      const after = path.state(jd, states(jd))?.position ?? ZERO;
      // Horizons' own Voyager and planet solutions differ by up to 13,600 km at these times.
      expect(distance(sum, after)).toBeLessThan(4e-6 * length(after));
    });
  });

  it('exists only during the mission', () => {
    expect(manifest.endJd).toBeGreaterThan(utcMsToJdTdb(SUPPORTED_RANGE_MS.max));
    expect(path.segmentAt(manifest.startJd - 0.01)).toBeUndefined();
    expect(path.segmentAt(manifest.endJd + 0.01)).toBeUndefined();
  });
});

describe('historical record', () => {
  it('cites a source for every moment, in order', () => {
    for (const moment of MOMENTS) expect(moment.source).toMatch(/^https:\/\/[\w.]*nasa\.gov\//);
    const times = MOMENTS.map((m) => m.utcMs);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it.each(flybys)('has the closest approach to $title at the published time', (moment) => {
    const heightAt = (minutes: number) => {
      const jd = utcMsToJdTdb(moment.utcMs + minutes * 60_000);
      return length(path.relative(segmentAt(jd), jd).position);
    };
    let best = -120;
    for (let m = -120; m <= 120; m++) if (heightAt(m) < heightAt(best)) best = m;
    expect(Math.abs(best)).toBeLessThan(2);
    // Heights published by NASA, rounded. Mean radii differ from the local radius by up to 5%.
    const published = { jupiter: 650_000, saturn: 101_000, uranus: 81_500, neptune: 4_800 };
    const planet = moment.planet as keyof typeof published;
    const height = heightAt(best) - BODIES[planet].radiusKm;
    expect(Math.abs(height / published[planet] - 1)).toBeLessThan(0.05);
  });

  it('opens flybys while the planet is sunlit', () => {
    for (const moment of flybys) {
      const jd = utcMsToJdTdb(viewTime(moment));
      const { position } = path.relative(segmentAt(jd), jd);
      const toSun = scale(testEphemeris.state(moment.planet, jd).position, -1);
      expect(dot(normalize(position), normalize(toSun))).toBeGreaterThan(0);
    }
  });
});

describe('tour', () => {
  it('visits every planet in order and lasts a few minutes', () => {
    const shots: string[] = [];
    let seconds = 0;
    for (let t = TOUR_START_MS; t < TOUR_END_MS; seconds += 1 / 30) {
      const shot = tourShot(t);
      if (shot.view === 'planet' && shots.at(-1) !== shot.planet) shots.push(shot.planet);
      t += (tourRate(t) * 1000) / 30;
    }
    expect(shots).toEqual(['earth', 'jupiter', 'saturn', 'uranus', 'neptune']);
    expect(seconds).toBeGreaterThan(120);
    expect(seconds).toBeLessThan(330);
  });
});

describe('spacecraft in the simulation', () => {
  const simulate = (iso: string) => {
    const sim = createSimulation(testEphemeris, Date.parse(iso));
    sim.trajectory = path;
    setTime(sim, sim.utcMs);
    return sim;
  };

  it('has a position only after launch', () => {
    expect(simulate('1977-08-20T12:00Z').craft).toBeUndefined();
    const sim = simulate('2026-12-31T00:00Z');
    expect(length(stateOf(sim, CRAFT_ID).position) / 149_597_870.7).toBeGreaterThan(140);
  });

  it('keeps the planet behind the spacecraft', () => {
    const sim = simulate('1986-01-24T12:00Z');
    chaseCraft(sim, 'uranus', true);
    expect(sim.camera.focus).toBe(CRAFT_ID);
    expect(sim.chase).toBe('uranus');
  });

  it('can be linked to', () => {
    const view: View = { body: CRAFT_ID, utcMs: Date.UTC(1989, 7, 25), distanceKm: 0.02, yaw: 1, pitch: 0.2, map: false };
    expect(parseView(encodeView(view))?.view).toMatchObject({ body: CRAFT_ID, distanceKm: 0.02 });
  });
});
