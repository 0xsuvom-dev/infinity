import { BODIES, type BodyRecord } from '../astronomy/bodies';
import type { State } from '../astronomy/ephemeris';
import { orientation } from '../astronomy/orientation';
import { add, cross, normalize, scale, subtract, type Vec3 } from '../coordinates/vec3';
import { seededRandom } from '../../utilities/seededRandom';
import { utcMsToJdTdb } from '../time/time';
import { STOCK, type Performance } from './upgrades';
import { createFlight, reject, type Course, type Flight, type FlightSpec, type Gate, type Rock } from './flight';

/*
 * The missions are invented, and the interface says so. Their places are real: every course is laid
 * out from the true positions of the Sun, Earth and the planet on the mission's date.
 */

export const MISSION_IDS = ['first-flight', 'far-side', 'broken-moon', 'ring-dive', 'jupiter-run', 'solar-storm'] as const;
export type MissionId = (typeof MISSION_IDS)[number];

export interface Mission extends FlightSpec {
  readonly id: MissionId;
  readonly title: string;
  /** One line for the list. */
  readonly pitch: string;
  /** What to do, shown before the start. */
  readonly briefing: string;
  readonly danger: string;
  /** What is real about it. */
  readonly fact: string;
  /** Stars that open it. */
  readonly needs: number;
  /** Times of the hard version, in seconds. */
  readonly hardTimes: { readonly limit: number; readonly silver: number; readonly gold: number };
  readonly hard?: boolean;
}

/** Smaller gates, more rocks and shorter times. */
export const hardVersion = (mission: Mission): Mission =>
  ({ ...mission, ...mission.hardTimes, hard: true });
const HARD_GATE_SIZE = 0.75;

export const MISSIONS: readonly Mission[] = [
  {
    id: 'first-flight',
    body: 'earth',
    title: 'First flight',
    pitch: 'Race low around Earth, from day into night',
    briefing: 'Fly through the rings of light. They lead you around Earth and over the city lights.',
    danger: 'Do not touch the ground.',
    fact: 'Earth, its size and its gravity are real. So are the cities below you.',
    startMs: Date.UTC(2026, 2, 20, 18),
    timeScale: 80, cruise: 16, boost: 28, acceleration: 0.2,
    needs: 0, hardTimes: { limit: 32, silver: 24, gold: 19 },
    limit: 75, silver: 46, gold: 33,
    level: 'planet',
  },
  {
    id: 'far-side',
    body: 'moon',
    title: 'The far side',
    pitch: 'Skim the Moon where no radio can reach you',
    briefing: 'Dive behind the Moon and come out the other side. Stay low: the rings are close to the ground.',
    danger: 'Behind the Moon you lose contact with Earth.',
    fact: 'The Moon really does block every signal from Earth on its far side.',
    startMs: Date.UTC(2026, 7, 10, 0),
    timeScale: 60, cruise: 7, boost: 12, acceleration: 0.11,
    needs: 1, hardTimes: { limit: 42, silver: 31, gold: 25 },
    limit: 75, silver: 48, gold: 36,
    level: 'planet',
  },
  {
    id: 'broken-moon',
    body: 'mars',
    title: 'Broken moon',
    pitch: 'Dodge what is left of Phobos above Mars',
    briefing: 'The moon Phobos has broken apart. Weave through the pieces. Pass close to one and you win extra boost.',
    danger: 'One touch is enough to destroy you.',
    fact: 'Phobos really is falling and will break apart in tens of millions of years. The pieces here are invented and far too big.',
    startMs: Date.UTC(2027, 1, 19),
    timeScale: 70, cruise: 8, boost: 14, acceleration: 0.13,
    needs: 2, hardTimes: { limit: 50, silver: 37, gold: 29 },
    limit: 80, silver: 50, gold: 38,
    level: 'planet',
  },
  {
    id: 'ring-dive',
    body: 'saturn',
    title: 'Ring dive',
    pitch: 'Thread the gaps in Saturn’s rings',
    briefing: 'Cross Saturn’s rings three times. The rings of light mark the gaps.',
    danger: 'The bright rings are full of ice. Touch them and the ship is gone.',
    fact: 'The gaps are where Voyager 2 measured them. Cassini flew between Saturn and its rings 22 times in 2017.',
    startMs: Date.UTC(2032, 5, 1),
    timeScale: 420, cruise: 32, boost: 54, acceleration: 0.08,
    needs: 3, hardTimes: { limit: 42, silver: 30, gold: 23 },
    limit: 80, silver: 48, gold: 34,
    level: 'equator',
  },
  {
    id: 'jupiter-run',
    body: 'jupiter',
    title: 'Jupiter run',
    pitch: 'Graze the biggest planet before your shield fails',
    briefing: 'Dive to the cloud tops and climb out again. Gravity gives you speed for free.',
    danger: 'Radiation eats your shield. The closer you are, the faster it goes.',
    fact: 'Jupiter’s gravity is 2.5 times Earth’s, and its radiation belts are the strongest of any planet.',
    startMs: Date.UTC(2026, 0, 10),
    timeScale: 420, cruise: 40, boost: 64, acceleration: 0.13,
    needs: 5, hardTimes: { limit: 38, silver: 27, gold: 22 },
    limit: 75, silver: 44, gold: 33,
    level: 'planet',
    radiation: { withinRadii: 0.9, drainPerSecond: 0.085 },
  },
  {
    id: 'solar-storm',
    body: 'mercury',
    title: 'Outrun the storm',
    pitch: 'Hide behind Mercury before a solar storm hits',
    briefing: 'A storm is coming from the Sun. Reach the shadow behind Mercury before the clock runs out.',
    danger: 'There is no second chance: be in the shadow in time.',
    fact: 'Storms of fast particles from the Sun are real, and rock does stop them. In reality some curve around, so a shadow protects less than here.',
    startMs: Date.UTC(2026, 4, 14),
    timeScale: 70, cruise: 11, boost: 19, acceleration: 0.16,
    needs: 7, hardTimes: { limit: 28, silver: 20, gold: 16.5 },
    limit: 42, silver: 34, gold: 25,
    level: 'planet',
    storm: true,
  },
];

export const missionById = (id: MissionId): Mission => {
  const mission = MISSIONS.find((m) => m.id === id);
  if (!mission) throw new Error(`Unknown mission ${id}`);
  return mission;
};

type Point = readonly [azimuthDeg: number, radii: number, heightRadii: number, gateRadii?: number];

/** Places points around a body. Azimuth runs from `ahead`, in the plane at right angles to `north`. */
function lay(radiusKm: number, ahead: Vec3, north: Vec3, points: readonly Point[]): Course {
  const x = normalize(reject(ahead, north));
  const y = cross(north, x);
  const place = ([azimuthDeg, radii, height]: Point): Vec3 => {
    const angle = (azimuthDeg * Math.PI) / 180;
    return scale(
      add(scale(add(scale(x, Math.cos(angle)), scale(y, Math.sin(angle))), radii), scale(north, height)),
      radiusKm,
    );
  };
  const [first, ...rest] = points;
  if (!first || rest.length === 0) throw new Error('A course needs a start and a gate');
  const start = place(first);
  const gates = rest.map((point, index): Gate => {
    const position = place(point);
    const before = index === 0 ? first : rest[index - 1];
    const after = rest[index + 1];
    // Face the way the course runs through this gate.
    const from = normalize(subtract(position, place(before ?? first)));
    const onwards = after ? normalize(subtract(place(after), position)) : from;
    return { position, normal: normalize(add(from, onwards)), radiusKm: (point[3] ?? 0.13) * radiusKm };
  });
  const [firstGate] = gates;
  return { start, heading: subtract(firstGate?.position ?? start, start), gates, rocks: [] };
}

const ROCKS_PER_LEG = 13;
const HARD_ROCKS_PER_LEG = 20;

/** Scatters rocks around the way between gates. The same course always gets the same rocks. */
function scatterRocks(course: Course, radiusKm: number, perLeg: number): Course {
  const random = seededRandom(20);
  const rocks: Rock[] = [];
  course.gates.forEach((gate, leg) => {
    const from = course.gates[leg - 1]?.position ?? course.start;
    const path = subtract(gate.position, from);
    const side = normalize(cross(path, from));
    const up = normalize(cross(side, path));
    for (let i = 0; i < perLeg; i++) {
      // Not next to a gate, so there is always time to line up.
      const along = 0.22 + 0.6 * ((i + random()) / perLeg);
      const angle = random() * Math.PI * 2;
      const away = radiusKm * 0.32 * Math.sqrt(random());
      rocks.push({
        position: add(
          add(from, scale(path, along)),
          add(scale(side, Math.cos(angle) * away), scale(up, Math.sin(angle) * away)),
        ),
        radiusKm: radiusKm * (0.018 + 0.05 * random() ** 2),
      });
    }
  });
  return { ...course, rocks };
}

/** Middle of the Cassini Division, and of the space between Saturn and its innermost ring, km. */
const CASSINI_DIVISION_KM = 119_900;
const INNER_GAP_KM = 67_800;

function courseFor(mission: Mission, states: BodyRecord<State>, pole: Vec3): Course {
  const { body } = mission;
  const { radiusKm } = BODIES[body];
  const center = states[body].position;
  const sun = normalize(subtract(states.sun.position, center));
  /** At right angles to sunlight, so that a course around it passes noon and midnight. */
  const acrossSun = normalize(reject(pole, sun));
  switch (mission.id) {
    case 'first-flight':
      return lay(radiusKm, sun, acrossSun, [
        [-105, 2.6, 0.3], [-68, 1.7, 0.1, 0.2], [-34, 1.32, 0, 0.17], [-4, 1.15, 0.1, 0.13],
        [26, 1.11, 0.03, 0.1], [56, 1.1, -0.07, 0.1], [84, 1.11, -0.02, 0.1], [114, 1.13, 0.05, 0.12],
        [146, 1.3, 0.1, 0.16],
      ]);
    case 'far-side': {
      const earth = normalize(subtract(states.earth.position, center));
      return lay(radiusKm, earth, normalize(reject(pole, earth)), [
        [36, 4.3, 0.4], [60, 2.3, 0.2, 0.24], [86, 1.5, 0, 0.2], [112, 1.2, -0.1, 0.16],
        [142, 1.16, 0.06, 0.14], [172, 1.15, -0.06, 0.14], [202, 1.17, 0.08, 0.14], [234, 1.28, 0, 0.16],
        [272, 1.7, 0.1, 0.2],
      ]);
    }
    case 'broken-moon':
      return scatterRocks(lay(radiusKm, sun, acrossSun, [
        [-95, 3.1, 0.3], [-58, 2.2, 0.1, 0.2], [-24, 1.75, -0.08, 0.17], [10, 1.55, 0.1, 0.16],
        [42, 1.5, -0.08, 0.16], [74, 1.5, 0.08, 0.16], [106, 1.75, 0, 0.18],
      ]), radiusKm, mission.hard ? HARD_ROCKS_PER_LEG : ROCKS_PER_LEG);
    case 'ring-dive': {
      const division = CASSINI_DIVISION_KM / radiusKm;
      return lay(radiusKm, sun, pole, [
        [-40, 3.5, 1.1], [-14, 2.6, 0.5, 0.12], [8, division, 0, 0.036], [38, 1.55, -0.32, 0.12],
        [82, INNER_GAP_KM / radiusKm, 0, 0.075], [122, 1.5, 0.34, 0.12], [152, division, 0, 0.036],
        [178, 2.5, -0.4, 0.14],
      ]);
    }
    case 'jupiter-run':
      return lay(radiusKm, sun, acrossSun, [
        [-126, 3.4, 0.5], [-90, 2.3, 0.3, 0.22], [-52, 1.55, 0.1, 0.18], [-20, 1.24, 0, 0.15],
        [10, 1.14, 0.08, 0.12], [40, 1.13, -0.05, 0.12], [72, 1.2, -0.12, 0.14], [106, 1.5, 0, 0.18],
        [138, 2.2, 0.2, 0.22],
      ]);
    case 'solar-storm':
      return lay(radiusKm, sun, acrossSun, [
        [28, 6.5, 0.8], [48, 3.9, 0.5, 0.25], [72, 2.2, 0.2, 0.2], [100, 1.45, 0, 0.16],
        [128, 1.3, -0.1, 0.15], [156, 1.35, 0.05, 0.15], [180, 1.8, 0, 0.3],
      ]);
  }
}

/** `states` must be those of the mission's start. */
export function startMission(
  mission: Mission, states: BodyRecord<State>, ship: Performance = STOCK,
): Flight {
  const { pole } = orientation(mission.body, utcMsToJdTdb(mission.startMs));
  const course = courseFor(mission, states, pole);
  const size = mission.hard ? HARD_GATE_SIZE : 1;
  const gates = course.gates.map((gate) => ({ ...gate, radiusKm: gate.radiusKm * size }));
  return createFlight(mission, { ...course, gates }, pole, ship);
}
