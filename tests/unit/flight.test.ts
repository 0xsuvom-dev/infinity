import { describe, expect, it } from 'vitest';
import { BODIES } from '../../src/engines/astronomy/bodies';
import { add, cross, distance, dot, length, normalize, scale, subtract } from '../../src/engines/coordinates/vec3';
import {
  autopilot, gravity, heightRatio, hidesEarth, inShadow, NO_CONTROLS, ringTransmission, starsFor, stepFlight,
  type Controls, type Flight,
} from '../../src/engines/flight/flight';
import { hardVersion, MISSIONS, missionById, startMission, type Mission } from '../../src/engines/flight/missions';
import { performanceOf, STOCK } from '../../src/engines/flight/upgrades';
import { utcMsToJdTdb } from '../../src/engines/time/time';
import { testEphemeris } from './testEphemeris';

const statesOf = (mission: Mission) => testEphemeris.allStates(utcMsToJdTdb(mission.startMs));
const begin = (id: Mission['id']) => {
  const mission = missionById(id);
  const states = statesOf(mission);
  return { mission, states, flight: startMission(mission, states) };
};
const isOver = (flight: Flight) => flight.phase === 'won' || flight.phase === 'lost';
const fly = (mission: Mission, steer: (flight: Flight) => Controls, frame = 1 / 60, ship = STOCK) => {
  const states = statesOf(mission);
  const flight = startMission(mission, states, ship);
  let hidden = false;
  while (!isOver(flight)) {
    stepFlight(flight, steer(flight), states, frame);
    hidden ||= hidesEarth(mission.body, flight.position, states);
  }
  return { flight, hidden, states };
};
/** Keys are either down or up, and the pilot reacts a quarter of a second late. */
const slowPilot = (boost: boolean) => {
  const seen: Controls[] = [];
  const key = (v: number) => (Math.abs(v) < 0.35 ? 0 : Math.sign(v));
  return (flight: Flight): Controls => {
    seen.push(autopilot(flight, boost));
    const { yaw, pitch, ...rest } = seen[Math.max(0, seen.length - 16)] ?? NO_CONTROLS;
    return { ...rest, yaw: key(yaw), pitch: key(pitch) };
  };
};
const FULL = performanceOf({ engine: 3, battery: 3, steering: 3, armour: 3 });
const report = (name: string, { flight }: { flight: Flight }) => {
  if (process.env['TUNE']) console.log(flight.spec.id, name, flight.phase, flight.loss ?? '', `${flight.nextGate}/${flight.gates.length}`, flight.elapsed.toFixed(1), 'shield', flight.shield.toFixed(2));
};

describe('missions', () => {
  it.each(MISSIONS)('$title earns three stars when flown well', (mission) => {
    const result = fly(mission, (flight) => autopilot(flight, true));
    report('best', result);
    expect(result.flight.phase).toBe('won');
    expect(starsFor(mission, result.flight.elapsed)).toBe(3);
  });

  it.each(MISSIONS)('$title can be won with keys and slow reactions', (mission) => {
    const result = fly(mission, slowPilot(false));
    report('slow', result);
    expect(result.flight.phase).toBe('won');
  });

  it.each(MISSIONS)('$title is lost without steering', (mission) => {
    const { flight } = fly(mission, () => NO_CONTROLS);
    expect(flight.phase).toBe('lost');
  });

  it.each(MISSIONS)('$title, hard, earns three stars with a full ship', (mission) => {
    const hard = hardVersion(mission);
    const { flight } = fly(hard, (f) => autopilot(f, true), 1 / 60, FULL);
    expect(flight.phase).toBe('won');
    expect(starsFor(hard, flight.elapsed)).toBe(3);
  });

  it.each(MISSIONS)('$title is faster with upgrades', (mission) => {
    const stock = fly(mission, (f) => autopilot(f, true)).flight;
    const full = fly(mission, (f) => autopilot(f, true), 1 / 60, FULL).flight;
    expect(full.phase).toBe('won');
    expect(full.elapsed).toBeLessThan(stock.elapsed * 0.95);
  });

  it('gives the same flight at any frame rate', () => {
    const mission = missionById('first-flight');
    const steady = () => ({ yaw: 0.1, pitch: 0.02, boost: true, brake: false });
    const fast = fly(mission, steady, 1 / 120).flight;
    const slow = fly(mission, steady, 1 / 30).flight;
    expect(distance(slow.position, fast.position)).toBeLessThan(1e-6);
    expect(slow.elapsed).toBe(fast.elapsed);
  });

  it('puts every gate where the ship can go', () => {
    for (const mission of MISSIONS) {
      const { flight } = begin(mission.id);
      for (const gate of flight.gates) {
        expect(heightRatio(mission.body, gate.position, flight.pole)).toBeGreaterThan(0.05);
        expect(length(gate.normal)).toBeCloseTo(1, 9);
        for (const rock of flight.rocks) {
          expect(distance(rock.position, gate.position)).toBeGreaterThan(rock.radiusKm);
        }
      }
    }
  });

  it('crosses the rings of Saturn only in real gaps', () => {
    const { flight } = begin('ring-dive');
    const crossings = flight.gates.filter((g) => Math.abs(dot(g.position, flight.pole)) < 1);
    expect(crossings).toHaveLength(3);
    for (const gate of crossings) {
      for (const offset of [-0.5, 0, 0.5]) {
        expect(ringTransmission(length(gate.position) + offset * gate.radiusKm)).toBeGreaterThan(200);
      }
    }
  });

  it('hides Earth on the far side of the Moon', () => {
    expect(fly(missionById('far-side'), (f) => autopilot(f, true)).hidden).toBe(true);
  });

  it('ends the storm mission in the shadow of Mercury', () => {
    const { flight, states } = begin('solar-storm');
    const last = flight.gates.at(-1);
    expect(last && inShadow('mercury', last.position, states)).toBe(true);
    expect(inShadow('mercury', flight.position, states)).toBe(false);
  });
});

describe('flight physics', () => {
  it('pulls with the real gravity at the surface', () => {
    const states = statesOf(missionById('first-flight'));
    const { gmKm3S2, radiusKm } = BODIES.earth;
    const pull = gravity('earth', [radiusKm, 0, 0], states);
    expect(length(pull)).toBeCloseTo(gmKm3S2 / radiusKm ** 2, 6);
    expect(length(pull) * 1000).toBeCloseTo(9.82, 1);
    expect(pull[0]).toBeLessThan(0);
  });

  it('leaves only the tide of distant bodies', () => {
    const states = statesOf(missionById('first-flight'));
    const at = [10_000, 0, 0] as const;
    const own = scale(at, -BODIES.earth.gmKm3S2 / 10_000 ** 3);
    const tide = length(subtract(gravity('earth', at, states), own));
    expect(tide).toBeGreaterThan(0);
    // The Moon and the Sun together, at 10,000 km from Earth's centre: about 2e-9 km/s².
    expect(tide).toBeLessThan(4e-9);
  });

  it('turns right and climbs as asked', () => {
    const { flight, states } = begin('first-flight');
    const right = cross(flight.forward, flight.up);
    const { up } = flight;
    stepFlight(flight, NO_CONTROLS, states, 3.01);
    stepFlight(flight, { ...NO_CONTROLS, yaw: 1 }, states, 0.3);
    expect(dot(flight.forward, right)).toBeGreaterThan(0.1);
    stepFlight(flight, { ...NO_CONTROLS, pitch: 1 }, states, 0.4);
    expect(dot(flight.forward, up)).toBeGreaterThan(0.1);
  });

  it('spends boost energy and wins it back', () => {
    const { flight, states, mission } = begin('first-flight');
    stepFlight(flight, NO_CONTROLS, states, 3.01);
    stepFlight(flight, { ...NO_CONTROLS, boost: true }, states, 2);
    expect(flight.energy).toBeLessThan(0.55);
    expect(length(flight.velocity)).toBeGreaterThan(mission.cruise * 1.4);
    const low = flight.energy;
    stepFlight(flight, NO_CONTROLS, states, 1);
    expect(flight.energy).toBeGreaterThan(low);
  });

  it('is destroyed by the ground, by thick rings and by rocks', () => {
    const ground = begin('first-flight');
    stepFlight(ground.flight, NO_CONTROLS, ground.states, 3.01);
    ground.flight.position = scale(normalize(ground.flight.position), BODIES.earth.radiusKm * 0.99);
    stepFlight(ground.flight, NO_CONTROLS, ground.states, 0.05);
    expect(ground.flight.loss).toBe('crash');

    const ice = begin('ring-dive');
    stepFlight(ice.flight, NO_CONTROLS, ice.states, 3.01);
    const across = normalize(cross(ice.flight.pole, [1, 0, 0]));
    // The B ring blocks nearly all light at 105,500 km.
    ice.flight.position = add(scale(across, 105_500), scale(ice.flight.pole, 60));
    ice.flight.velocity = scale(ice.flight.pole, -30);
    ice.flight.forward = scale(ice.flight.pole, -1);
    ice.flight.up = across;
    stepFlight(ice.flight, NO_CONTROLS, ice.states, 0.1);
    expect(ice.flight.loss).toBe('rings');

    const debris = begin('broken-moon');
    stepFlight(debris.flight, NO_CONTROLS, debris.states, 3.01);
    const rock = debris.flight.rocks[0];
    if (!rock) throw new Error('No rocks');
    debris.flight.position = rock.position;
    stepFlight(debris.flight, NO_CONTROLS, debris.states, 0.05);
    expect(debris.flight.loss).toBe('rock');
  });

  it('rewards a near miss once', () => {
    const { flight, states } = begin('broken-moon');
    stepFlight(flight, NO_CONTROLS, states, 3.01);
    const rock = flight.rocks[0];
    if (!rock) throw new Error('No rocks');
    flight.energy = 0;
    flight.position = add(rock.position, scale(flight.up, rock.radiusKm * 1.5));
    stepFlight(flight, NO_CONTROLS, states, 0.05);
    expect(flight.events.filter((e) => e === 'near')).toHaveLength(1);
    expect(flight.energy).toBeGreaterThan(0.19);
  });

  it('loses the shield low over Jupiter', () => {
    const { flight, states } = begin('jupiter-run');
    stepFlight(flight, NO_CONTROLS, states, 3.01);
    flight.position = scale(normalize(flight.position), BODIES.jupiter.radiusKm * 1.3);
    stepFlight(flight, NO_CONTROLS, states, 0.5);
    expect(flight.shield).toBeLessThan(1);
  });
});

describe('upgrades', () => {
  const ready = (id: Mission['id'], armour: number) => {
    const { mission, states } = begin(id);
    const ship = performanceOf({ engine: 0, battery: 0, steering: 0, armour });
    const flight = startMission(mission, states, ship);
    stepFlight(flight, NO_CONTROLS, states, 3.01);
    return { flight, states };
  };

  it('armour takes one rock per level, and one rock costs only one', () => {
    const { flight, states } = ready('broken-moon', 1);
    const [first, second] = flight.rocks;
    if (!first || !second) throw new Error('No rocks');
    flight.position = first.position;
    stepFlight(flight, NO_CONTROLS, states, 0.1);
    expect(flight.phase).toBe('flying');
    expect(flight.armour).toBe(0);
    expect(flight.nearMisses).toBe(0);
    flight.position = second.position;
    stepFlight(flight, NO_CONTROLS, states, 0.05);
    expect(flight.loss).toBe('rock');
  });

  it('armour does not help against the ground', () => {
    const { flight, states } = ready('first-flight', 3);
    flight.position = scale(normalize(flight.position), BODIES.earth.radiusKm * 0.99);
    stepFlight(flight, NO_CONTROLS, states, 0.05);
    expect(flight.loss).toBe('crash');
  });

  it('counts a gap when the armour smashed through beside it', () => {
    const { flight, states } = ready('ring-dive', 1);
    flight.nextGate = 1;
    const gate = flight.gates[1];
    if (!gate) throw new Error('No gate');
    // Three gate radii inwards is the thick B ring.
    const inwards = scale(normalize(gate.position), length(gate.position) - 3 * gate.radiusKm);
    flight.position = add(inwards, scale(flight.pole, 60));
    flight.forward = scale(flight.pole, -1);
    flight.up = normalize(gate.position);
    flight.velocity = scale(flight.pole, -30);
    stepFlight(flight, NO_CONTROLS, states, 0.1);
    expect(flight.armour).toBe(0);
    expect(flight.nextGate).toBe(2);
  });

  it('the storm mission ends as a win for a ship that waits in the shadow', () => {
    const { flight, states } = ready('solar-storm', 0);
    const last = flight.gates.at(-1);
    if (!last) throw new Error('No gate');
    flight.elapsed = flight.spec.limit - 0.02;
    flight.position = scale(last.position, 0.95);
    stepFlight(flight, NO_CONTROLS, states, 0.1);
    expect(flight.phase).toBe('won');
    expect(flight.elapsed).toBe(flight.spec.limit);
    expect(starsFor(flight.spec, flight.elapsed)).toBe(1);
  });
});
