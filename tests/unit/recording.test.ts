import { describe, expect, it } from 'vitest';
import { distance } from '../../src/engines/coordinates/vec3';
import { autopilot, NO_CONTROLS, type Flight } from '../../src/engines/flight/flight';
import { MISSIONS, missionById, startMission, type Mission } from '../../src/engines/flight/missions';
import { createPilot, stepPilot, type Pilot } from '../../src/engines/flight/pilot';
import { loadRun, sampleAt, secondsOf, storeRun, type Recording } from '../../src/engines/flight/recording';
import { createReplay } from '../../src/engines/flight/replay';
import { utcMsToJdTdb } from '../../src/engines/time/time';
import { testEphemeris } from './testEphemeris';

const FRAME = 1 / 60;
const memory = () => {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
};
type Moment = Pick<Flight, 'elapsed' | 'position' | 'nextGate'>;
/** Flies to the end and keeps every frame, to compare with the recording. */
function fly(mission: Mission, steer: boolean): { pilot: Pilot; frames: Moment[]; run: Recording } {
  const states = testEphemeris.allStates(utcMsToJdTdb(mission.startMs));
  const pilot = createPilot(startMission(mission, states), states);
  const { flight } = pilot;
  pilot.running = true;
  const frames: Moment[] = [];
  while (flight.phase === 'countdown' || flight.phase === 'flying') {
    Object.assign(pilot.controls, steer ? autopilot(flight, true) : NO_CONTROLS);
    stepPilot(pilot, FRAME, false);
    const { elapsed, position, nextGate } = flight;
    frames.push({ elapsed, position, nextGate });
  }
  return { pilot, frames, run: { samples: pilot.samples, gateTimes: flight.gateTimes } };
}

describe('recording', () => {
  it.each(MISSIONS)('$title: follows the real path closely and ends exactly where the flight did', (mission) => {
    const { pilot, frames, run } = fly(mission, true);
    const smallest = Math.min(...pilot.flight.gates.map((g) => g.radiusKm));
    for (const { elapsed, position } of frames) {
      const state = sampleAt(run, elapsed, mission.timeScale);
      expect(distance(state?.position ?? [0, 0, 0], position)).toBeLessThan(smallest * 0.02);
    }
    expect(secondsOf(run)).toBe(pilot.flight.elapsed);
    expect(sampleAt(run, 1e9, mission.timeScale)?.position).toEqual(pilot.flight.position);
    expect(run.gateTimes).toHaveLength(pilot.flight.gates.length);
  });

  it('comes back from storage nearly the same, in under 100 kB', () => {
    const { run } = fly(missionById('ring-dive'), true);
    const store = memory();
    expect(storeRun(store, 'ring-dive', false, run)).toBe(true);
    const loaded = loadRun(store, 'ring-dive', false);
    expect(loaded?.samples).toHaveLength(run.samples.length);
    loaded?.samples.forEach((sample, i) => {
      expect(distance(sample.position, run.samples[i]?.position ?? [0, 0, 0])).toBeLessThan(0.02);
    });
    expect([...store.values.values()].join('').length).toBeLessThan(100_000);
    expect(loadRun(store, 'ring-dive', true)).toBeUndefined();
  });

  it('keeps only the fastest run', () => {
    const { run } = fly(missionById('first-flight'), true);
    const store = memory();
    const slower = { ...run, samples: run.samples.map((s) => ({ ...s, time: s.time * 1.2 })) };
    storeRun(store, 'first-flight', false, slower);
    storeRun(store, 'first-flight', false, run);
    storeRun(store, 'first-flight', false, slower);
    const loaded = loadRun(store, 'first-flight', false);
    expect(loaded && secondsOf(loaded)).toBeCloseTo(secondsOf(run), 3);
  });

  it('ignores damaged runs and never overwrites a newer version', () => {
    const { run } = fly(missionById('first-flight'), true);
    const key = 'infinity.run.first-flight';
    for (const bad of ['{', 'null', '{"version":1}', '{"version":1,"rows":[1,2],"gateTimes":[]}',
      `{"version":1,"gateTimes":[],"rows":[${Array(30).fill(0).join()}]}`]) {
      const store = memory();
      store.setItem(key, bad);
      expect(loadRun(store, 'first-flight', false)).toBeUndefined();
    }
    const newer = memory();
    newer.setItem(key, '{"version":2}');
    expect(storeRun(newer, 'first-flight', false, run)).toBe(false);
    expect(newer.getItem(key)).toBe('{"version":2}');
  });
});

describe('replay', () => {
  it.each([true, false])('shows the same flight and end (won: %s) without touching the finished one', (steer) => {
    const { pilot, run } = fly(missionById('broken-moon'), steer);
    const { flight } = pilot;
    const before = { elapsed: flight.elapsed, position: flight.position, nextGate: flight.nextGate, points: flight.nearMisses };
    const replay = createReplay(pilot);
    let gates = 0;
    let frames = 0;
    while (replay.flight.phase === 'flying' && frames++ < 10_000) {
      stepPilot(replay, FRAME, false);
      gates += replay.flight.events.splice(0).filter((e) => e === 'gate').length;
    }
    expect(replay.flight.phase).toBe(steer ? 'won' : 'lost');
    expect(replay.flight.position).toEqual(flight.position);
    expect(replay.flight.nextGate).toBe(flight.nextGate);
    expect(gates).toBe(steer ? flight.gates.length - 1 : flight.nextGate);
    expect(replay.replay?.finished).toBe(pilot);
    expect({ elapsed: flight.elapsed, position: flight.position, nextGate: flight.nextGate, points: flight.nearMisses }).toEqual(before);
    expect(run.samples).toEqual(pilot.samples);
  });
});
