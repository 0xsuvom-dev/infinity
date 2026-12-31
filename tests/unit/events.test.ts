import { describe, expect, it } from 'vitest';
import type { BodyId } from '../../src/engines/astronomy/bodies';
import {
  alignmentTimes,
  eventsInYear,
  lunarEclipse,
  moonPhaseTimes,
  seasonTimes,
  solarEclipse,
  type Eclipse,
} from '../../src/engines/astronomy/events';
import { jdTdbToUtcMs, utcMsToJdTdb } from '../../src/engines/time/time';
import fixture from '../fixtures/events.json';
import { testEphemeris as eph } from './testEphemeris';

const nearestMinutes = (times: number[], utcMs: number): number =>
  Math.min(...times.map((jd) => Math.abs(jdTdbToUtcMs(jd) - utcMs))) / 60_000;

/** TD and TDB agree to 2 ms. */
const tdToJd = (td: string): number => Date.parse(td) / 86_400_000 + 2_440_587.5;

describe('seasons and phases against the US Naval Observatory', () => {
  // Published to the nearest minute.
  it('seasons agree within 1 minute', () => {
    for (const { utc } of fixture.seasons) {
      const jd = utcMsToJdTdb(Date.parse(utc));
      const times = [0, 90, 180, 270].flatMap((l) => seasonTimes(eph, jd - 15, jd + 15, l));
      expect(nearestMinutes(times, Date.parse(utc))).toBeLessThan(1);
    }
  });

  it('Moon phases agree within 1 minute', () => {
    const angles: Record<string, number> = {
      'New Moon': 0, 'First Quarter': 90, 'Full Moon': 180, 'Last Quarter': 270,
    };
    for (const { name, utc } of fixture.moonPhases) {
      const jd = utcMsToJdTdb(Date.parse(utc));
      const times = moonPhaseTimes(eph, jd - 3, jd + 3, angles[name] ?? NaN);
      expect(nearestMinutes(times, Date.parse(utc))).toBeLessThan(1);
    }
  });
});

describe('eclipses 2001 to 2049 against the NASA Five Millennium Catalogs', () => {
  const start = tdToJd('2001-01-01T00:00:00Z');
  const end = tdToJd('2050-01-01T00:00:00Z');
  const compare = (
    found: Eclipse[],
    catalog: { td: string; type: string; gamma: number }[],
  ) => {
    expect(found.map((e) => e.type).join('')).toBe(catalog.map((e) => e.type).join(''));
    found.forEach((eclipse, i) => {
      const expected = catalog[i];
      if (!expected) throw new Error('Missing catalogue entry');
      expect(Math.abs(eclipse.jdTdb - tdToJd(expected.td)) * 1440).toBeLessThan(1);
      expect(Math.abs(eclipse.gamma - expected.gamma)).toBeLessThan(0.002);
    });
  };

  it('finds every solar eclipse with the right type', () => {
    const found = moonPhaseTimes(eph, start, end, 0).flatMap((jd) => solarEclipse(eph, jd) ?? []);
    compare(found, fixture.solarEclipses);
  });

  it('finds every lunar eclipse with the right type', () => {
    const found = moonPhaseTimes(eph, start, end, 180).flatMap((jd) => lunarEclipse(eph, jd) ?? []);
    compare(found, fixture.lunarEclipses);
  });
});

describe('planetary events', () => {
  it('oppositions agree with Horizons within 15 minutes', () => {
    for (const { body, jdUt } of fixture.oppositions) {
      const utcMs = (jdUt - 2_440_587.5) * 86_400_000;
      const jd = utcMsToJdTdb(utcMs);
      const times = alignmentTimes(eph, body as BodyId, jd - 10, jd + 10, 180);
      expect(nearestMinutes(times, utcMs)).toBeLessThan(15);
    }
  });

  it('finds exactly the known transits from 2001 to 2049', () => {
    const dates: string[] = [];
    for (let year = 2001; year < 2050; year++) {
      for (const e of eventsInYear(eph, year)) {
        if (e.kind === 'transit') dates.push(`${e.title.slice(11)} ${new Date(e.utcMs).toISOString().slice(0, 10)}`);
      }
    }
    expect(dates).toEqual([
      'Mercury 2003-05-07', 'Venus 2004-06-08', 'Mercury 2006-11-08', 'Venus 2012-06-06',
      'Mercury 2016-05-09', 'Mercury 2019-11-11', 'Mercury 2032-11-13', 'Mercury 2039-11-07',
      'Mercury 2049-05-07',
    ]);
  });

  it('lists a year in order without duplicates, including the edges of coverage', () => {
    for (const year of [1950, 2026, 2049]) {
      const events = eventsInYear(eph, year);
      expect(events.filter((e) => e.kind === 'season')).toHaveLength(4);
      expect(new Set(events.map((e) => e.id)).size).toBe(events.length);
      expect(events.map((e) => e.utcMs)).toEqual(events.map((e) => e.utcMs).sort((a, b) => a - b));
    }
    expect(eventsInYear(eph, 2050)).toEqual([]);
  });
});
