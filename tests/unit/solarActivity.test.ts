import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  flareBrightness,
  LAST_SPOT_MS,
  SolarActivity,
  solarCoverage,
  solarDirection,
  solarManifest,
  type FlareRow,
} from '../../src/engines/astronomy/solarActivity';
import { orientation } from '../../src/engines/astronomy/orientation';
import { cross, dot, normalize } from '../../src/engines/coordinates/vec3';
import { flareScale } from '../../src/engines/rendering/sunView';
import { layoutSpots, spotRadius } from '../../src/engines/rendering/sunspots';
import { utcMsToJdTdb } from '../../src/engines/time/time';
import { testEphemeris } from './testEphemeris';

const spotFile = readFileSync(`public/${solarManifest.sunspots.file}`);
const flareFile = readFileSync(`public/${solarManifest.flares.file}`);
const activity = new SolarActivity(
  new Uint16Array(spotFile.buffer.slice(spotFile.byteOffset, spotFile.byteOffset + spotFile.length)),
  JSON.parse(flareFile.toString()) as FlareRow[],
);
const at = (iso: string) => activity.groupsAt(Date.parse(iso));

describe('solar record', () => {
  it('matches its manifest', () => {
    const sha = (data: Buffer) => createHash('sha256').update(data).digest('hex');
    expect(sha(spotFile)).toBe(solarManifest.sunspots.sha256);
    expect(sha(flareFile)).toBe(solarManifest.flares.sha256);
  });

  it('has the region that caused the storms of May 2024', () => {
    const [largest] = at('2024-05-09T12:00:00Z');
    expect(largest?.number).toBe(13664);
    expect(largest?.latitudeDeg).toBeLessThan(-15);
    expect(largest?.compactness).toBe(2);
  });

  it('follows the solar cycle', () => {
    const year = (y: number) => {
      let total = 0;
      for (let day = 0; day < 365; day += 5) total += activity.groupsAt(Date.UTC(y, 0, 1 + day)).length;
      return total / 73;
    };
    expect(year(1958)).toBeGreaterThan(8);
    expect(year(2008)).toBeLessThan(1);
    expect(year(2014)).toBeGreaterThan(4);
  });

  it('interpolates between days and fades groups at the ends of their record', () => {
    const area = (iso: string) => at(iso).find((g) => g.number === 13664)?.area ?? 0;
    const [before, middle, after] = ['09T00', '09T12', '10T00'].map((t) => area(`2024-05-${t}:00:00Z`));
    expect(middle).toBeCloseTo(((before ?? 0) + (after ?? 0)) / 2, 6);
    expect(area('2024-04-20T00:00:00Z')).toBe(0);
  });

  it('puts spots on the side of the Sun that faces Earth', () => {
    // Carrington longitudes and our rotation model must agree, or spots would be misplaced.
    let worst = 0;
    for (let y = 1951; y <= 2026; y++) {
      const ms = Date.UTC(y, 5, 15);
      const jd = utcMsToJdTdb(ms);
      const { pole, primeMeridian } = orientation('sun', jd);
      const third = cross(primeMeridian, pole);
      const earth = normalize(testEphemeris.position('earth', jd));
      for (const group of activity.groupsAt(ms)) {
        const [x, y1, z] = solarDirection(group.latitudeDeg, group.longitudeDeg);
        const facing =
          x * dot(primeMeridian, earth) + y1 * dot(pole, earth) + z * dot(third, earth);
        worst = Math.min(worst, facing);
      }
    }
    // Up to a day of fading can carry a group 13 degrees past the edge.
    expect(worst).toBeGreaterThan(-Math.sin((16 * Math.PI) / 180));
  });
});

describe('flares', () => {
  const find = (iso: string) => activity.flares.find((f) => f.startMs === Date.parse(iso));

  it('has the strongest flares on record', () => {
    expect(find('2003-11-04T19:29:00Z')).toMatchObject({ size: 'X28.0', place: { latitudeDeg: -19 } });
    // Classes before 28 April 1980 are whole numbers.
    expect(find('1978-07-11T10:54:00Z')?.size).toBe('X15.0');
    expect(find('2024-05-14T16:46:00Z')?.size).toBe('X8.7');
  });

  it('has only possible classes and durations', () => {
    for (const { size, startMs, peakMs, endMs } of activity.flares) {
      expect(size).toMatch(/^(M[1-9]\.\d|X\d+\.\d)$/);
      expect(peakMs).toBeGreaterThanOrEqual(startMs);
      expect(endMs).toBeGreaterThan(startMs);
      expect(endMs - startMs).toBeLessThanOrEqual(24 * 3_600_000);
    }
  });

  it('rise to the peak and fall halfway by the recorded end', () => {
    const flare = { startMs: 0, peakMs: 600_000, endMs: 1_200_000, size: 'M1.0' };
    expect(flareBrightness(flare, -1)).toBe(0);
    expect(flareBrightness(flare, 300_000)).toBeCloseTo(0.5);
    expect(flareBrightness(flare, 600_000)).toBe(1);
    expect(flareBrightness(flare, 1_200_000)).toBeCloseTo(0.5);
    expect(flareBrightness(flare, 6_000_000)).toBe(0);
  });

  it('are found at a moment and in both directions', () => {
    const during = Date.parse('2003-11-04T19:50:00Z');
    expect(activity.flaresAt(during)[0]?.size).toBe('X28.0');
    const next = activity.strongFlare(during, 1);
    const previous = activity.strongFlare(next?.startMs ?? 0, -1);
    expect(activity.strongFlare(during, -1)?.startMs).toBeLessThan(Date.UTC(2003, 10, 4));
    expect(next?.startMs).toBeGreaterThan(during);
    expect(previous?.size).toBe('X28.0');
    expect(activity.strongFlare(Date.UTC(1970, 0, 1), -1)).toBeUndefined();
  });

  it('look larger with class, within limits', () => {
    expect(flareScale('M1.0')).toBeCloseTo(0.3);
    expect(flareScale('X1.0')).toBeCloseTo(0.65);
    expect(flareScale('X28.0')).toBe(1);
  });
});

describe('record coverage', () => {
  it('never claims data outside the record', () => {
    expect(solarCoverage(Date.UTC(1960, 0, 1))).toBe('no-flares');
    expect(solarCoverage(Date.UTC(2003, 0, 1))).toBe('complete');
    expect(solarCoverage(LAST_SPOT_MS + 2 * 86_400_000)).toBe('none');
    expect(activity.groupsAt(LAST_SPOT_MS + 2 * 86_400_000)).toHaveLength(0);
  });
});

describe('spot layout', () => {
  const group = {
    number: 1, area: 500, longitudeDeg: 0, latitudeDeg: 20, lengthDeg: 10, compactness: 1, spots: 12,
  };
  const areaOf = (radius: number) => radius ** 2 / 2e-6;

  it('keeps the recorded area', () => {
    for (const change of [{}, { spots: 1 }, { spots: 2 }, { lengthDeg: 0 }, { spots: 0 }, { spots: 90 }]) {
      const total = layoutSpots({ ...group, ...change }).reduce((sum, s) => sum + areaOf(s.radius), 0);
      expect(total).toBeCloseTo(500, 6);
    }
    expect(areaOf(spotRadius(80))).toBeCloseTo(80);
  });

  it('is repeatable, with the leading spot west and nearer the equator', () => {
    expect(layoutSpots(group)).toEqual(layoutSpots(group));
    const [leader, follower] = layoutSpots(group);
    expect(leader?.west).toBeGreaterThan(follower?.west ?? 0);
    expect(leader?.north).toBeLessThan(follower?.north ?? 0);
    const south = layoutSpots({ ...group, latitudeDeg: -20 });
    expect(south[0]?.north).toBeGreaterThan(south[1]?.north ?? 0);
  });
});
