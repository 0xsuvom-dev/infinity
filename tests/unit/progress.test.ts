import { describe, expect, it } from 'vitest';
import type { Flight } from '../../src/engines/flight/flight';
import { hardVersion, MISSIONS } from '../../src/engines/flight/missions';
import {
  buy, canBuy, isOpen, loadProgress, MAX_STARS, newlyOpen, NEW_PLAYER, paintOpen, pointsFor, pointsLeft,
  recordFlight, starsOf, storeProgress, totalStars, withSaved, type Progress,
} from '../../src/engines/flight/progress';
import { PAINTS, UPGRADE_COSTS } from '../../src/engines/flight/upgrades';

const memory = (initial?: string) => {
  let value = initial ?? null;
  return { getItem: () => value, setItem: (_: string, next: string) => { value = next; } };
};
const played: Progress = {
  best: { 'first-flight': 30, 'far-side': 45 }, hard: { 'first-flight': 22 }, earned: 950,
  levels: { engine: 1, battery: 0, steering: 2, armour: 0 }, paint: 'night',
};
const finished = (elapsed: number, phase: Flight['phase'] = 'won') =>
  ({ phase, elapsed, spec: MISSIONS[0], nextGate: 8, nearMisses: 1 }) as unknown as Flight;

describe('points', () => {
  it('pays for losing, more for winning, and double for hard', () => {
    expect(pointsFor(3, 0, 0, false)).toBe(30);
    expect(pointsFor(8, 1, 3, false)).toBe(290);
    expect(pointsFor(8, 1, 3, true)).toBe(580);
  });

  it('pays for the first upgrade within a few flights', () => {
    expect(pointsFor(8, 0, 2, false) * 2).toBeGreaterThan(UPGRADE_COSTS[0]);
  });

  it('spends points on upgrades, up to the top level', () => {
    expect(canBuy(NEW_PLAYER, 'engine')).toBe(false);
    expect(buy(NEW_PLAYER, 'engine')).toBe(NEW_PLAYER);
    let rich: Progress = { ...NEW_PLAYER, earned: 2100 };
    for (const left of [1900, 1300, 100]) {
      rich = buy(rich, 'engine');
      expect(pointsLeft(rich)).toBe(left);
    }
    expect(rich.levels.engine).toBe(3);
    expect(canBuy({ ...rich, earned: 99_999 }, 'engine')).toBe(false);
  });
});

describe('unlocks', () => {
  it('opens only the first mission for a new player', () => {
    expect(MISSIONS.filter(({ id }) => isOpen(NEW_PLAYER, id)).map(({ id }) => id)).toEqual(['first-flight']);
    expect(MISSIONS.some(({ id }) => isOpen(NEW_PLAYER, id, true))).toBe(false);
    expect(PAINTS.filter(({ id }) => paintOpen(NEW_PLAYER, id)).map(({ id }) => id)).toEqual(['white']);
  });

  it('can always go on: every mission and paint is reachable from what is open before it', () => {
    let stars = 0;
    for (const { needs } of MISSIONS) {
      expect(needs).toBeLessThanOrEqual(stars);
      stars += 3;
    }
    // Two stars per mission, as the slow test pilot gets, are enough for all missions.
    MISSIONS.forEach(({ needs }, i) => expect(needs).toBeLessThanOrEqual(i * 2));
    expect(MAX_STARS).toBe(36);
    for (const { needs } of PAINTS) expect(needs).toBeLessThanOrEqual(MAX_STARS);
  });

  it('keeps a finished mission open, whatever it needs now', () => {
    expect(isOpen({ ...NEW_PLAYER, best: { 'solar-storm': 41 } }, 'solar-storm')).toBe(true);
  });

  it('records a win and says what it opened', () => {
    const { progress, points } = recordFlight(NEW_PLAYER, 'first-flight', false, finished(40));
    expect(points).toBe(240);
    expect(progress.best['first-flight']).toBe(40);
    expect(newlyOpen(NEW_PLAYER, progress)).toEqual([
      'Mission: The far side', 'Mission: Broken moon', 'Hard version: First flight',
    ]);
    const slower = recordFlight(progress, 'first-flight', false, finished(50));
    expect(slower.progress.best['first-flight']).toBe(40);
    expect(newlyOpen(progress, slower.progress)).toEqual([]);
  });

  it('pays for a lost flight without a time', () => {
    const { progress, points } = recordFlight(NEW_PLAYER, 'first-flight', false, finished(12, 'lost'));
    expect(points).toBe(90);
    expect(progress.best).toEqual({});
  });
});

describe('saved progress', () => {
  it('comes back as it was', () => {
    const store = memory();
    expect(storeProgress(store, played)).toBe(true);
    expect(loadProgress(store)).toEqual(played);
    expect(totalStars(played)).toBe(3 + 2 + 2);
  });

  it('keeps times from version 1 and pays for them', () => {
    const progress = loadProgress(memory('{"version":1,"best":{"first-flight":30,"far-side":45}}'));
    expect(progress.best).toEqual({ 'first-flight': 30, 'far-side': 45 });
    expect(progress.earned).toBe(200 + 150);
    expect(starsOf(progress, 'first-flight')).toBe(3);
  });

  it('ignores damaged data and paint that is not open', () => {
    expect(loadProgress(memory('{oops'))).toEqual(NEW_PLAYER);
    expect(loadProgress(memory('{"version":2,"best":{"first-flight":-3,"other":5},"earned":"x","levels":{"engine":99,"battery":1.5},"paint":"gold"}')))
      .toEqual({ ...NEW_PLAYER, levels: { ...NEW_PLAYER.levels, engine: 3 } });
  });

  it('never overwrites a newer version', () => {
    const newer = memory('{"version":3,"best":{}}');
    expect(storeProgress(newer, played)).toBe(false);
    expect(newer.getItem()).toBe('{"version":3,"best":{}}');
  });

  it('merges what another tab saved', () => {
    const store = memory();
    storeProgress(store, { ...played, best: { 'first-flight': 28 }, earned: 1200 });
    const merged = withSaved(store, { ...played, levels: { ...played.levels, armour: 1 }, paint: 'white' });
    expect(merged.best).toEqual({ 'first-flight': 28, 'far-side': 45 });
    expect(merged).toMatchObject({ earned: 1200, levels: { steering: 2, armour: 1 }, paint: 'white' });
  });

  it('has star times in the right order', () => {
    for (const mission of MISSIONS) {
      for (const { gold, silver, limit } of [mission, hardVersion(mission)]) {
        expect(gold).toBeLessThan(silver);
        expect(silver).toBeLessThan(limit);
      }
      expect(hardVersion(mission).limit).toBeLessThan(mission.limit);
    }
  });
});
