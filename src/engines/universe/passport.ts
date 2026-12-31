import { BODIES, BODY_IDS, type BodyId } from '../astronomy/bodies';
import { viewOffset } from '../camera/orbitCamera';
import { AU_KM } from '../coordinates/mapScale';
import { cross, distance, dot, length, normalize, subtract, type Vec3 } from '../coordinates/vec3';
import { CRAFT_ID } from '../missions/craft';
import { MOMENTS } from '../missions/voyager2';
import { stateOf, sunOffsetInRadii, type Simulation } from './simulation';

/*
 * The passport records what the player has seen with the camera. It never claims a landing or a
 * discovery. A stamp is earned only when the thing itself is on screen, checked against the
 * physical state rather than against which button was pressed.
 */

const FLYBYS = ['jupiter', 'saturn', 'uranus', 'neptune'] as const;
type Flyby = (typeof FLYBYS)[number];

export type StampId =
  | BodyId
  | `flyby-${Flyby}`
  | 'voyager-2'
  | 'tour'
  | 'solar-eclipse'
  | 'lunar-eclipse'
  | 'transit'
  | 'flare'
  | 'city-lights'
  | 'whole-system';

export interface Stamp {
  readonly id: StampId;
  readonly name: string;
  /** How to earn it. */
  readonly hint: string;
  /** Body whose colour and shape the stamp shows. */
  readonly body: BodyId | typeof CRAFT_ID;
  /** False when finding it is the game, so there is no shortcut. */
  readonly shortcut: boolean;
}

export interface StampPage {
  readonly title: string;
  readonly stamps: readonly Stamp[];
}

export const STAMP_PAGES: readonly StampPage[] = [
  {
    title: 'Places',
    stamps: BODY_IDS.map((id) => ({
      id,
      name: BODIES[id].name,
      hint: `Fly to ${id === 'sun' || id === 'moon' ? `the ${BODIES[id].name}` : BODIES[id].name}.`,
      body: id,
      shortcut: true,
    })),
  },
  {
    title: 'With Voyager 2',
    stamps: [
      { id: CRAFT_ID, name: 'Voyager 2', hint: 'See the spacecraft up close.', body: CRAFT_ID, shortcut: true },
      ...FLYBYS.map((planet): Stamp => ({
        id: `flyby-${planet}`,
        name: `${BODIES[planet].name} flyby`,
        hint: `Be beside Voyager 2 on the day it passed ${BODIES[planet].name}.`,
        body: planet,
        shortcut: true,
      })),
      { id: 'tour', name: 'Whole tour', hint: 'Watch the Voyager 2 tour to the end.', body: CRAFT_ID, shortcut: true },
    ],
  },
  {
    title: 'In the sky',
    stamps: [
      { id: 'solar-eclipse', name: 'Solar eclipse', hint: 'See the Moon’s shadow fall on Earth.', body: 'sun', shortcut: true },
      { id: 'lunar-eclipse', name: 'Lunar eclipse', hint: 'See Earth’s shadow fall on the Moon.', body: 'moon', shortcut: true },
      { id: 'transit', name: 'Planet and Sun', hint: 'See Mercury or Venus cross in front of the Sun.', body: 'mercury', shortcut: true },
      { id: 'flare', name: 'Solar flare', hint: 'Watch one of the strongest recorded flares.', body: 'sun', shortcut: true },
    ],
  },
  {
    title: 'Special views',
    stamps: [
      { id: 'city-lights', name: 'City lights', hint: 'Turn Earth until you are on its night side.', body: 'earth', shortcut: false },
      { id: 'whole-system', name: 'All planets', hint: 'See the whole Solar System at once.', body: 'sun', shortcut: true },
    ],
  },
];

export const STAMPS: readonly Stamp[] = STAMP_PAGES.flatMap((page) => page.stamps);
export const stampById = (id: StampId): Stamp | undefined => STAMPS.find((s) => s.id === id);

/** Near enough for a body to fill a good part of the view. Arrival is at 4.5 radii. */
const CLOSE_RADII = 8;
const CRAFT_CLOSE_KM = 0.05;
const FLYBY_WINDOW_MS = 12 * 3_600_000;
const WHOLE_SYSTEM_KM = 30 * AU_KM;

/** Distance of a point from the line that continues from the Sun through `through`. */
function shadowAxisDistance(sun: Vec3, through: Vec3, point: Vec3): number {
  const axis = normalize(subtract(through, sun));
  return length(cross(subtract(point, through), axis));
}

/** Everything on screen now that has a stamp. */
export function stampsInView(sim: Simulation): StampId[] {
  const { camera, states, mapBlend, utcMs } = sim;
  if (mapBlend > 0) return mapBlend === 1 ? ['whole-system'] : [];
  if (camera.travelProgress < 1) return [];
  const { focus, distanceKm, magnification } = camera;
  const found: StampId[] = [];
  if (focus === CRAFT_ID) {
    if (!sim.craft || distanceKm > CRAFT_CLOSE_KM) return [];
    found.push(CRAFT_ID);
    for (const planet of FLYBYS) {
      const moment = MOMENTS.find((m) => m.planet === planet);
      if (moment && Math.abs(moment.utcMs - utcMs) < FLYBY_WINDOW_MS) found.push(`flyby-${planet}`);
    }
    return found;
  }
  if (focus === 'sun' && distanceKm > WHOLE_SYSTEM_KM) return ['whole-system'];
  if ((focus === 'mercury' || focus === 'venus') && magnification > 1) {
    const earthToPlanet = subtract(states[focus].position, states.earth.position);
    const earthToSun = subtract(states.sun.position, states.earth.position);
    const separation = Math.acos(Math.min(1, dot(normalize(earthToPlanet), normalize(earthToSun))));
    // A real transit seen from Earth, with the planet also in front of the Sun in this view.
    return length(earthToPlanet) < length(earthToSun) &&
      separation < BODIES.sun.radiusKm / length(earthToSun) &&
      sunOffsetInRadii(sim) < 1
      ? ['transit']
      : [];
  }
  if (distanceKm > CLOSE_RADII * BODIES[focus].radiusKm) return [];
  found.push(focus);

  const view = viewOffset(camera);
  const sun = states.sun.position;
  const earth = states.earth.position;
  const moon = states.moon.position;
  const position = stateOf(sim, focus).position;
  /** Cosine between the camera's side and the direction of another body. */
  const facing = (target: Vec3) => dot(view, normalize(subtract(target, position)));

  if (focus === 'earth') {
    if (facing(sun) < -0.5) found.push('city-lights');
    const moonDistance = distance(earth, moon);
    // The outer shadow widens beyond the Moon.
    const shadow =
      BODIES.moon.radiusKm +
      (moonDistance * (BODIES.sun.radiusKm + BODIES.moon.radiusKm)) / distance(sun, moon);
    const between = distance(sun, moon) < distance(sun, earth);
    const reach = shadow + BODIES.earth.radiusKm;
    if (between && facing(sun) > 0 && shadowAxisDistance(sun, moon, earth) < reach) {
      found.push('solar-eclipse');
    }
  }
  if (focus === 'moon') {
    // Only the dark inner shadow counts, because the outer one is hardly visible.
    const shadow =
      BODIES.earth.radiusKm -
      (distance(earth, moon) * (BODIES.sun.radiusKm - BODIES.earth.radiusKm)) / distance(sun, earth);
    const behind = distance(sun, moon) > distance(sun, earth);
    const reach = shadow + BODIES.moon.radiusKm;
    if (behind && facing(sun) > 0 && shadowAxisDistance(sun, earth, moon) < reach) {
      found.push('lunar-eclipse');
    }
  }
  if (focus === 'sun' && facing(earth) > 0) {
    // Flares are recorded only on the side that faced Earth.
    const flares = sim.solar?.flaresAt(utcMs) ?? [];
    if (flares.some((flare) => flare.size.startsWith('X') && flare.place)) found.push('flare');
  }
  return found;
}

export interface Visa {
  /** When the player saw it, by their own clock. */
  readonly seenMs: number;
  /** The date in the simulation at that moment. */
  readonly simulatedMs: number;
}
export type Passport = Readonly<Record<string, Visa>>;

const KEY = 'infinity.passport';
const VERSION = 1;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const isVisa = (value: unknown): value is Visa => {
  const { seenMs, simulatedMs } = (value ?? {}) as Record<string, unknown>;
  return Number.isFinite(seenMs) && Number.isFinite(simulatedMs);
};

interface Stored {
  passport: Passport;
  /** Written by a newer version of the game, so this one must not overwrite it. */
  newer: boolean;
}

/** Damaged entries are dropped. Unknown stamps are kept, so an older version loses nothing. */
function read(store: Store): Stored {
  try {
    const value = JSON.parse(store.getItem(KEY) ?? 'null') as {
      version?: unknown;
      stamps?: unknown;
    } | null;
    if (typeof value?.version !== 'number') return { passport: {}, newer: false };
    // Migrations from older versions go here when VERSION rises.
    if (typeof value.stamps !== 'object' || value.stamps === null) {
      return { passport: {}, newer: value.version > VERSION };
    }
    const entries = Object.entries(value.stamps).filter(([, visa]) => isVisa(visa));
    return { passport: Object.fromEntries(entries) as Passport, newer: value.version > VERSION };
  } catch {
    return { passport: {}, newer: false };
  }
}

export const loadPassport = (store: Store): Passport => read(store).passport;

/** Adds to what is stored, so two open tabs do not erase each other's stamps. */
export function storePassport(store: Store, passport: Passport): boolean {
  const stored = read(store);
  if (stored.newer) return false;
  try {
    const stamps = { ...passport, ...stored.passport };
    store.setItem(KEY, JSON.stringify({ version: VERSION, stamps }));
    return true;
  } catch {
    return false;
  }
}

export const stampCount = (passport: Passport): number =>
  STAMPS.filter((stamp) => passport[stamp.id]).length;
