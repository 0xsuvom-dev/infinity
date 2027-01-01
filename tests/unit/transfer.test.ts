import { describe, expect, it } from 'vitest';
import { BODIES } from '../../src/engines/astronomy/bodies';
import { distance, length, subtract, type Vec3 } from '../../src/engines/coordinates/vec3';
import {
  advice, changePlan, createTrip, forecast, FUEL_KM_S, launch, moonDistance, moonOrbit, starsForFuel, stepTrip, type MoonTrip, type Plan,
} from '../../src/engines/flight/moonTrip';
import { loadProgress, NEW_PLAYER, recordTrip, starsOfTrip, storeProgress, totalStars } from '../../src/engines/flight/progress';
import { coast, MU_MOON, orbitAround, skyFrom, type Motion } from '../../src/engines/flight/transfer';
import artemis from '../fixtures/artemis.json';
import { testEphemeris } from './testEphemeris';

const vector = (v: readonly number[]): Vec3 => [v[0] ?? NaN, v[1] ?? NaN, v[2] ?? NaN];

describe('coasting between Earth and the Moon', () => {
  /** Largest distance from the real spacecraft, km. It also vents gas and turns, which is not modelled. */
  it.each([['outbound', 200], ['flyby', 60]] as const)('follows Artemis II, %s, within %i km', (name, limit) => {
    const rows = artemis.coasts[name];
    const [first] = rows;
    if (!first) throw new Error('No data');
    const skyAt = skyFrom(testEphemeris, first.jdTdb);
    let now: Motion = { seconds: 0, position: vector(first.positionKm), velocity: vector(first.velocityKmS) };
    let nearest = Infinity;
    for (const row of rows.slice(1)) {
      now = coast(now, (row.jdTdb - first.jdTdb) * 86_400 - now.seconds, skyAt);
      expect(distance(now.position, vector(row.positionKm))).toBeLessThan(limit);
      nearest = Math.min(nearest, distance(now.position, skyAt(now.seconds).moon));
    }
    if (name === 'flyby') expect(nearest).toBeLessThan(15_000);
  });

  it('does not depend on the frame rate', () => {
    const start = createTrip(testEphemeris, { angle: 48, burn: 3.15 });
    const whole = coast(start.motion, 300_000, start.skyAt);
    let parts = start.motion;
    for (let i = 0; i < 3000; i++) parts = coast(parts, 100, start.skyAt);
    expect(distance(whole.position, parts.position)).toBeLessThan(5);
  });

  it('knows the shape of an orbit', () => {
    const speed = Math.sqrt(MU_MOON / 2000);
    expect(orbitAround(MU_MOON, [2000, 0, 0], [0, speed, 0]).low).toBeCloseTo(2000, 2);
    expect(orbitAround(MU_MOON, [2000, 0, 0], [0, speed * Math.SQRT2 * 1.001, 0]).high).toBe(Infinity);
    // Speed for an ellipse that reaches 6000 km: v² = mu (2/r - 1/a).
    const ellipse = orbitAround(MU_MOON, [2000, 0, 0], [0, Math.sqrt(MU_MOON * (1 / 1000 - 1 / 4000)), 0]);
    expect(ellipse.low).toBeCloseTo(2000, 2);
    expect(ellipse.high).toBeCloseTo(6000, 2);
  });
});

describe('trip to the Moon', () => {
  const GOOD: Plan = { angle: 47.5, burn: 3.15 };
  /** Brakes when told to, and lets go `late` seconds after being told to. */
  const fly = (plan: Plan, brakes = true, late = 0.25): MoonTrip => {
    const trip = createTrip(testEphemeris, plan);
    launch(trip);
    let told = 0;
    for (let frame = 0; frame < 60 * 200 && trip.phase === 'flying'; frame++) {
      const now = advice(trip);
      if (now === 'release') told += 1 / 60;
      if (now === 'brake' || now === 'late' || now === 'more') trip.brake = brakes;
      if (told > late) trip.brake = false;
      stepTrip(trip, 1 / 60);
    }
    return trip;
  };

  it('starts with a plan that misses, and can be changed into one that works', () => {
    const trip = createTrip(testEphemeris);
    expect(forecast(trip).kind).toBe('miss');
    changePlan(trip, GOOD);
    expect(forecast(trip).kind).toBe('pass');
  });

  it('says what is wrong with a plan', () => {
    const at = (angle: number, burn: number) => forecast(createTrip(testEphemeris, { angle, burn }));
    expect(at(40, 3.05)).toMatchObject({ kind: 'miss', where: 'short' });
    expect(at(20, 3.15)).toMatchObject({ kind: 'miss', where: 'behind' });
    expect(at(60, 3.2)).toMatchObject({ kind: 'miss', where: 'ahead' });
    expect(at(46, 3.15)).toEqual({ kind: 'hit' });
  });

  it('can be won with slow reactions, in the time it takes in reality', () => {
    const trip = fly(GOOD, true, 0.5);
    expect(trip.phase).toBe('won');
    const { lowKm, highKm } = moonOrbit(trip);
    expect(lowKm).toBeGreaterThan(15);
    expect(highKm).toBeLessThan(20_000);
    expect(trip.motion.seconds / 86_400).toBeGreaterThan(3);
    expect(trip.motion.seconds / 86_400).toBeLessThan(5);
    expect(trip.played).toBeLessThan(60);
    expect(starsForFuel(trip.fuel)).toBe(3);
  });

  it('gives fewer stars for a fast trip, which needs more braking', () => {
    const trip = fly({ angle: 39, burn: 3.2 });
    expect(trip.phase).toBe('won');
    expect(trip.motion.seconds / 86_400).toBeLessThan(3);
    expect(starsForFuel(trip.fuel)).toBeLessThan(3);
  });

  it('stays in the orbit it reached', () => {
    const trip = fly(GOOD);
    for (let i = 0; i < 60 * 30; i++) {
      stepTrip(trip, 1 / 60);
      expect(moonDistance(trip)).toBeLessThan(BODIES.moon.radiusKm + 22_000);
    }
    // Left open for ten minutes, Earth's pull must not turn a won trip into a crash.
    for (let i = 0; i < 60 * 600; i++) stepTrip(trip, 1 / 60);
    expect(trip.phase).toBe('won');
    expect(trip.events.filter((e) => e === 'lost')).toEqual([]);
  });

  it.each([
    ['missed', GOOD, false], ['moon', { angle: 46, burn: 3.15 }, false], ['away', { angle: 20, burn: 3.25 }, true],
  ] as const)('can be lost: %s', (loss, plan, brakes) => {
    const trip = fly(plan, brakes);
    expect(trip.loss).toBe(loss);
  });

  it('crashes when the brake is never released', () => {
    const trip = fly(GOOD, true, 999);
    expect(trip.loss).toBe('moon');
    expect(trip.fuel).toBeGreaterThanOrEqual(0);
  });

  it('a push that is too weak falls back to Earth', () => {
    const trip = fly({ angle: 0, burn: 3.05 });
    expect(['earth', 'away']).toContain(trip.loss);
  });

  it('does not brake far from the Moon', () => {
    const trip = createTrip(testEphemeris, GOOD);
    launch(trip);
    trip.brake = true;
    for (let i = 0; i < 120; i++) stepTrip(trip, 1 / 60);
    expect(trip.fuel).toBeCloseTo(FUEL_KM_S - GOOD.burn, 9);
  });

  it('saves the best trip and counts its stars', () => {
    const trip = fly(GOOD);
    const { progress, points } = recordTrip(NEW_PLAYER, trip);
    expect(points).toBe(250);
    expect(starsOfTrip(progress)).toBe(3);
    expect(totalStars(progress)).toBe(3);
    let saved = '';
    const store = { getItem: () => saved || null, setItem: (_: string, v: string) => { saved = v; } };
    storeProgress(store, progress);
    expect(loadProgress(store)).toEqual(progress);
    const worse = recordTrip(progress, { ...trip, fuel: 0.1 }).progress;
    expect(worse.moonFuel).toBe(progress.moonFuel);
    expect(length(subtract(trip.motion.position, trip.skyAt(trip.motion.seconds).moon))).toBe(moonDistance(trip));
  });
});
