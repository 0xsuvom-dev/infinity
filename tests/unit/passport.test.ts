import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODY_IDS } from '../../src/engines/astronomy/bodies';
import { eventsInYear, type EventKind } from '../../src/engines/astronomy/events';
import { SolarActivity, solarManifest, type FlareRow } from '../../src/engines/astronomy/solarActivity';
import { anglesTowards } from '../../src/engines/camera/orbitCamera';
import { scale } from '../../src/engines/coordinates/vec3';
import { CRAFT_ID } from '../../src/engines/missions/craft';
import { Trajectory, trajectoryManifests } from '../../src/engines/missions/trajectory';
import { MOMENTS, viewTime } from '../../src/engines/missions/voyager2';
import {
  loadPassport,
  STAMPS,
  stampsInView,
  stampCount,
  storePassport,
} from '../../src/engines/universe/passport';
import {
  chaseCraft,
  createSimulation,
  goToBody,
  goToFacing,
  goToTransit,
  setMap,
  setTime,
  stepSimulation,
  telescopeLostSun,
} from '../../src/engines/universe/simulation';
import { testEphemeris } from './testEphemeris';

const NOW = Date.UTC(2026, 5, 1);
const buffer = (path: string) => {
  const file = readFileSync(`public/${path}`);
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer;
};
const start = (utcMs = NOW) => createSimulation(testEphemeris, utcMs);
const atEvent = (kind: EventKind, year: number, title = '') => {
  const event = eventsInYear(testEphemeris, year).find((e) => e.kind === kind && e.title.includes(title));
  if (!event) throw new Error(`No ${title} ${kind} in ${year}`);
  const sim = start(event.utcMs);
  goToFacing(sim, event.focus, event.viewFrom, true);
  return { sim, event };
};

describe('stamps', () => {
  it('have unique ids', () => {
    expect(new Set(STAMPS.map((s) => s.id)).size).toBe(STAMPS.length);
    expect(STAMPS).toHaveLength(22);
  });

  it.each(BODY_IDS)('are given for visiting %s, up close and after arriving', (id) => {
    const sim = start();
    goToBody(sim, id, false);
    if (id !== 'earth') expect(stampsInView(sim)).toEqual([]);
    goToBody(sim, id, true);
    expect(stampsInView(sim)).toContain(id);
    sim.camera.distanceKm *= 10;
    expect(stampsInView(sim)).not.toContain(id);
  });

  it('are not given for a normal day', () => {
    const sim = start();
    for (const id of BODY_IDS) {
      goToBody(sim, id, true);
      expect(stampsInView(sim)).toEqual([id]);
    }
  });

  it.each(['Total', 'Annular', 'Partial'])('are given for a %s solar eclipse', (title) => {
    const { sim, event } = atEvent('solar-eclipse', title === 'Partial' ? 2025 : title === 'Total' ? 2026 : 2027, title);
    expect(stampsInView(sim)).toContain('solar-eclipse');
    setTime(sim, event.utcMs + 6 * 3_600_000);
    expect(stampsInView(sim)).not.toContain('solar-eclipse');
    setTime(sim, event.utcMs);
    goToFacing(sim, 'earth', 'sun', true);
    sim.camera.yaw += Math.PI;
    sim.camera.pitch *= -1;
    expect(stampsInView(sim)).toEqual(['earth', 'city-lights']);
  });

  it('are given for a lunar eclipse in the dark shadow only', () => {
    expect(stampsInView(atEvent('lunar-eclipse', 2025, 'Total').sim)).toContain('lunar-eclipse');
    expect(stampsInView(atEvent('lunar-eclipse', 2026, 'Partial').sim)).toContain('lunar-eclipse');
    expect(stampsInView(atEvent('lunar-eclipse', 2027, 'Penumbral').sim)).toEqual(['moon']);
  });

  it.each([2032, 2012])('are given for the transit of %i, with the planet small on the Sun', (year) => {
    const { sim, event } = atEvent('transit', year);
    const planet = event.focus as 'mercury' | 'venus';
    // Up close the planet hides the Sun, so there is nothing to see.
    expect(stampsInView(sim)).toEqual([planet]);
    goToTransit(sim, planet, true);
    expect(stampsInView(sim)).toEqual(['transit']);
    expect(telescopeLostSun(sim)).toBe(false);
    setTime(sim, event.utcMs + 2 * 86_400_000);
    expect(stampsInView(sim)).toEqual([]);
    expect(telescopeLostSun(sim)).toBe(true);
    goToBody(sim, planet, true);
    expect(sim.camera.magnification).toBe(1);
  });

  it('are given for Earth’s night side', () => {
    const sim = start();
    const { yaw, pitch } = anglesTowards(sim.states.earth.position);
    goToBody(sim, 'earth', true);
    Object.assign(sim.camera, { yaw, pitch });
    expect(stampsInView(sim)).toContain('city-lights');
  });

  it('are given for a strong flare on the side in view', () => {
    const sim = start(Date.parse('2003-11-04T19:50:00Z'));
    const { sunspots, flares } = solarManifest;
    sim.solar = new SolarActivity(
      new Uint16Array(buffer(sunspots.file)),
      JSON.parse(new TextDecoder().decode(buffer(flares.file))) as FlareRow[],
    );
    goToFacing(sim, 'sun', 'earth', true);
    expect(stampsInView(sim)).toContain('flare');
    const behind = anglesTowards(scale(sim.states.earth.position, -1));
    Object.assign(sim.camera, behind);
    expect(stampsInView(sim)).toEqual(['sun']);
  });

  it('are given for the whole system only when the map has opened', () => {
    const sim = start();
    setMap(sim, true, 'earth', false);
    stepSimulation(sim, 0.1, 0);
    expect(stampsInView(sim)).toEqual([]);
    setMap(sim, true, 'earth', true);
    expect(stampsInView(sim)).toEqual(['whole-system']);
  });

  it('are given for every Voyager 2 flyby, on its day', () => {
    const manifest = trajectoryManifests[CRAFT_ID];
    const sim = start();
    sim.trajectory = new Trajectory(new Float64Array(buffer(manifest.file)), manifest);
    for (const moment of MOMENTS) {
      if (!moment.planet || moment.planet === 'earth') continue;
      setTime(sim, viewTime(moment));
      chaseCraft(sim, moment.planet, true);
      expect(stampsInView(sim)).toEqual([CRAFT_ID, `flyby-${moment.planet}`]);
    }
    setTime(sim, NOW);
    chaseCraft(sim, 'neptune', true);
    expect(stampsInView(sim)).toEqual([CRAFT_ID]);
  });
});

describe('saved passport', () => {
  const visa = { seenMs: 1, simulatedMs: 2 };
  const memory = (initial?: string) => {
    let value = initial ?? null;
    return { getItem: () => value, setItem: (_: string, v: string) => void (value = v) };
  };

  it('survives a reload and merges with another tab', () => {
    const store = memory();
    expect(storePassport(store, { mars: visa })).toBe(true);
    expect(storePassport(store, { venus: visa })).toBe(true);
    expect(loadPassport(store)).toEqual({ mars: visa, venus: visa });
    expect(stampCount(loadPassport(store))).toBe(2);
  });

  it('drops damaged entries and keeps stamps it does not know', () => {
    const stamps = { mars: visa, venus: { seenMs: 'x' }, saturn: null, pluto: visa };
    const store = memory(JSON.stringify({ version: 1, stamps }));
    expect(loadPassport(store)).toEqual({ mars: visa, pluto: visa });
    expect(stampCount(loadPassport(store))).toBe(1);
    for (const bad of ['{', '[]', '7', 'null', '{"version":1,"stamps":3}']) {
      expect(loadPassport(memory(bad))).toEqual({});
    }
  });

  it('never overwrites a passport from a newer version', () => {
    const text = JSON.stringify({ version: 2, stamps: { mars: visa }, extra: true });
    const store = memory(text);
    expect(loadPassport(store)).toEqual({ mars: visa });
    expect(storePassport(store, { venus: visa })).toBe(false);
    expect(store.getItem()).toBe(text);
  });

  it('reports blocked storage', () => {
    const blocked = {
      getItem: () => null,
      setItem: () => { throw new Error('blocked'); },
    };
    expect(storePassport(blocked, { mars: visa })).toBe(false);
  });
});
