import { describe, expect, it } from 'vitest';
import { distance, dot, normalize, subtract } from '../../src/engines/coordinates/vec3';
import { JOURNEY_STOPS, LAST_STOP, restingStop, stepJourney } from '../../src/engines/universe/journey';
import { createSimulation, goToBody, stepSimulation } from '../../src/engines/universe/simulation';
import { testEphemeris } from './testEphemeris';

const start = (utcMs = Date.UTC(2026, 11, 31)) => createSimulation(testEphemeris, utcMs);
type Sim = ReturnType<typeof start>;
const frame = (sim: Sim, instant = false) => {
  stepSimulation(sim, 1 / 60, 1);
  stepJourney(sim, 1 / 60, instant);
};
const goTo = (sim: Sim, stop: (typeof JOURNEY_STOPS)[number]) => {
  sim.journey.goal = JOURNEY_STOPS.indexOf(stop);
  frame(sim, true);
};
const fromEarth = (sim: Sim) => distance(sim.cameraPosition, sim.states.earth.position);

describe('scroll sequence', () => {
  it('leaves the camera alone until the player scrolls', () => {
    const sim = start();
    const { yaw } = sim.camera;
    sim.camera.goalYaw += 0.1;
    for (let i = 0; i < 120; i++) frame(sim);
    expect(sim.camera.yaw).toBeCloseTo(yaw + 0.1, 3);
  });

  it('moves away from Earth without a jump, and never towards it before Saturn', () => {
    const sim = start();
    let before = 0;
    for (let goal = 1; goal <= 4; goal += 0.01) {
      sim.journey.goal = goal;
      frame(sim, false);
      const now = fromEarth(sim);
      if (before > 0 && sim.journey.progress > 1) {
        expect(now).toBeGreaterThan(before * 0.999);
        expect(now).toBeLessThan(before * 1.6);
      }
      before = now;
    }
  });

  it('gives time to read every stop when one swipe goes to the end', () => {
    const sim = start();
    sim.journey.goal = LAST_STOP;
    const frames = JOURNEY_STOPS.map(() => 0);
    for (let i = 0; i < 1200; i++) {
      frame(sim);
      const near = Math.round(sim.journey.progress);
      if (Math.abs(sim.journey.progress - near) < 0.3) frames[near] = (frames[near] ?? 0) + 1;
    }
    for (const count of frames.slice(1)) expect(count / 60).toBeGreaterThan(1.6);
    expect(sim.camera.focus).toBe('saturn');
  });

  it.each([Date.UTC(2026, 11, 31), Date.UTC(2027, 0, 8), Date.UTC(2027, 5, 20)])(
    'shows the Moon and Earth to the right of the text (%i)',
    (utcMs) => {
      const sim = start(utcMs);
      const isToTheRight = (target: 'moon' | 'earth') => {
        const forward = normalize(subtract(sim.states[sim.camera.focus as 'earth' | 'sun'].position, sim.cameraPosition));
        const right = normalize([forward[1], -forward[0], 0]);
        const direction = normalize(subtract(sim.states[target].position, sim.cameraPosition));
        expect(dot(direction, forward)).toBeGreaterThan(Math.cos(0.4));
        return dot(direction, right) > 0.1;
      };
      goTo(sim, 'moon');
      expect(isToTheRight('moon')).toBe(true);
      goTo(sim, 'sun');
      expect(isToTheRight('earth')).toBe(true);
    },
  );

  it.each([
    [1.83, true, 2],
    [1.3, true, 2],
    [1.05, true, 1],
    [2.7, false, 2],
    [2.95, false, 3],
    [3, true, 3],
    [3, false, 3],
    [0, true, 0],
    [LAST_STOP, true, LAST_STOP],
  ])('comes to rest at a stop (%f, forward %s)', (position, forward, stop) => {
    expect(restingStop(position, forward) + 0).toBe(stop);
  });

  it('arrives at Saturn, and returns to the first view', () => {
    const sim = start();
    const first = { ...sim.camera };
    sim.journey.goal = LAST_STOP;
    for (let i = 0; i < 1200; i++) frame(sim);
    expect(sim.camera.focus).toBe('saturn');
    expect(distance(sim.cameraPosition, sim.states.saturn.position)).toBeCloseTo(sim.camera.distanceKm, 0);
    sim.journey.goal = 0;
    for (let i = 0; i < 600; i++) frame(sim);
    expect(sim.journey.start).toBeUndefined();
    expect(sim.camera).toMatchObject({ focus: 'earth', travelProgress: 1 });
    expect(sim.camera.distanceKm).toBeCloseTo(first.distanceKm, 0);
    expect(sim.camera.yaw).toBeCloseTo(first.yaw, 6);
  });

  it('hands over to a normal flight from the middle', () => {
    const sim = start();
    goTo(sim, 'planets');
    const there = sim.cameraPosition;
    goToBody(sim, 'earth', false);
    stepSimulation(sim, 1e-6, 1);
    expect(distance(sim.cameraPosition, there)).toBeLessThan(1e-3 * sim.camera.distanceKm);
    for (let i = 0; i < 600; i++) stepSimulation(sim, 1 / 60, 1);
    expect(fromEarth(sim)).toBeLessThan(40_000);
  });
});
