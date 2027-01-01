import { starsFor, type Flight, type Stars } from './flight';
import { hardVersion, MISSION_IDS, MISSIONS, missionById, type Mission, type MissionId } from './missions';
import { FUEL_KM_S, starsForFuel, type MoonTrip } from './moonTrip';
import { MAX_LEVEL, PAINTS, UPGRADE_COSTS, UPGRADE_IDS, type Levels, type PaintId, type UpgradeId } from './upgrades';

type Times = Readonly<Partial<Record<MissionId, number>>>;

/** Everything a player has earned. Values only grow, so that two open tabs can be merged. */
export interface Progress {
  /** Best time of each mission, in seconds. */
  readonly best: Times;
  readonly hard: Times;
  /** Most fuel left after reaching Moon orbit, km/s. Undefined until then. */
  readonly moonFuel?: number;
  /** All points ever earned. What is left to spend follows from the upgrades. */
  readonly earned: number;
  readonly levels: Levels;
  readonly paint: PaintId;
}

const KEY = 'infinity.flights';
/** Version 1 held only `best`. */
const VERSION = 2;

const NO_LEVELS: Levels = { engine: 0, battery: 0, steering: 0, armour: 0 };
export const NEW_PLAYER: Progress = { best: {}, hard: {}, earned: 0, levels: NO_LEVELS, paint: 'white' };

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export const versionOf = (mission: MissionId, hard: boolean): Mission =>
  hard ? hardVersion(missionById(mission)) : missionById(mission);

const POINTS = { gate: 10, near: 10, win: 50, star: 50 };
const HARD_FACTOR = 2;

export function pointsFor(gates: number, nearMisses: number, stars: Stars | 0, hard: boolean): number {
  const points =
    gates * POINTS.gate + nearMisses * POINTS.near + (stars > 0 ? POINTS.win : 0) + stars * POINTS.star;
  return points * (hard ? HARD_FACTOR : 1);
}

export function starsOf(progress: Progress, id: MissionId, hard = false): Stars | 0 {
  const time = (hard ? progress.hard : progress.best)[id];
  return time === undefined ? 0 : starsFor(versionOf(id, hard), time);
}

export const starsOfTrip = ({ moonFuel }: Progress): Stars | 0 =>
  moonFuel === undefined ? 0 : starsForFuel(moonFuel);

export const totalStars = (progress: Progress): number =>
  MISSION_IDS.reduce<number>((sum, id) => sum + starsOf(progress, id) + starsOf(progress, id, true), starsOfTrip(progress));
export const MAX_STARS = MISSION_IDS.length * 6 + 3;

/** Stars in the normal version that open the hard one. */
export const HARD_NEEDS = 2;

/** A mission that was ever finished stays open. */
export const isOpen = (progress: Progress, id: MissionId, hard = false): boolean =>
  hard
    ? starsOf(progress, id) >= HARD_NEEDS || progress.hard[id] !== undefined
    : totalStars(progress) >= missionById(id).needs || progress.best[id] !== undefined;

export const paintOpen = (progress: Progress, id: PaintId): boolean =>
  totalStars(progress) >= (PAINTS.find((p) => p.id === id)?.needs ?? Infinity);

const spent = (levels: Levels): number =>
  UPGRADE_IDS.reduce(
    (sum, id) => sum + UPGRADE_COSTS.slice(0, levels[id]).reduce<number>((a, b) => a + b, 0),
    0,
  );
export const pointsLeft = (progress: Progress): number =>
  Math.max(0, progress.earned - spent(progress.levels));

/** Price of the next level, or undefined at the top. */
export const nextCost = (progress: Progress, id: UpgradeId): number | undefined =>
  UPGRADE_COSTS[progress.levels[id]];

export const canBuy = (progress: Progress, id: UpgradeId): boolean =>
  (nextCost(progress, id) ?? Infinity) <= pointsLeft(progress);

export const buy = (progress: Progress, id: UpgradeId): Progress =>
  canBuy(progress, id)
    ? { ...progress, levels: { ...progress.levels, [id]: progress.levels[id] + 1 } }
    : progress;

/** Adds what a finished flight earned. */
export function recordFlight(
  progress: Progress, id: MissionId, hard: boolean, flight: Flight,
): { progress: Progress; points: number } {
  const won = flight.phase === 'won';
  const points = pointsFor(
    flight.nextGate, flight.nearMisses, won ? starsFor(flight.spec, flight.elapsed) : 0, hard,
  );
  const part = hard ? 'hard' : 'best';
  const times = won
    ? { ...progress[part], [id]: Math.min(flight.elapsed, progress[part][id] ?? Infinity) }
    : progress[part];
  return { progress: { ...progress, [part]: times, earned: progress.earned + points }, points };
}

const TRIP_POINTS = { tried: 20, arrived: 50, orbit: 100, star: 50 };
/** Adds what a trip to the Moon earned. */
export function recordTrip(progress: Progress, { phase, arrived, fuel }: MoonTrip): { progress: Progress; points: number } {
  if (phase !== 'won') {
    const points = arrived ? TRIP_POINTS.arrived : TRIP_POINTS.tried;
    return { progress: { ...progress, earned: progress.earned + points }, points };
  }
  const points = TRIP_POINTS.orbit + TRIP_POINTS.star * starsForFuel(fuel);
  const moonFuel = Math.max(fuel, progress.moonFuel ?? 0);
  return { progress: { ...progress, moonFuel, earned: progress.earned + points }, points };
}

/** What `after` can do that `before` could not, in words. */
export function newlyOpen(before: Progress, after: Progress): string[] {
  const missions = MISSIONS.filter(({ id }) => !isOpen(before, id) && isOpen(after, id));
  const hard = MISSIONS.filter(({ id }) => !isOpen(before, id, true) && isOpen(after, id, true));
  const paints = PAINTS.filter(({ id }) => !paintOpen(before, id) && paintOpen(after, id));
  return [
    ...missions.map(({ title }) => `Mission: ${title}`),
    ...hard.map(({ title }) => `Hard version: ${title}`),
    ...paints.map(({ name }) => `Paint: ${name}`),
  ];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function readTimes(value: unknown, hard: boolean): Times {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    MISSION_IDS.flatMap((id) => {
      const time = value[id];
      return typeof time === 'number' && time > 0 && time <= versionOf(id, hard).limit ? [[id, time]] : [];
    }),
  );
}

function read(store: Store): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(store.getItem(KEY) ?? 'null');
    if (isRecord(value) && typeof value['version'] === 'number') return value;
  } catch {
    // Damaged or blocked storage counts as empty.
  }
  return undefined;
}

export function loadProgress(store: Store): Progress {
  const saved = read(store);
  const version = saved?.['version'];
  if (!saved || (version !== 1 && version !== VERSION)) return NEW_PLAYER;
  const best = readTimes(saved['best'], false);
  if (version === 1) {
    // Flights from before points existed count as one win each, without gates.
    const old: Progress = { ...NEW_PLAYER, best };
    const earned = MISSIONS.reduce((sum, mission) => {
      const stars = starsOf(old, mission.id);
      return stars === 0 ? sum : sum + pointsFor(0, 0, stars, false);
    }, 0);
    return { ...old, earned };
  }
  const { earned, levels, paint, moonFuel } = saved;
  const progress: Progress = {
    best,
    hard: readTimes(saved['hard'], true),
    ...(typeof moonFuel === 'number' && moonFuel >= 0 && moonFuel < FUEL_KM_S && { moonFuel }),
    earned: typeof earned === 'number' && Number.isFinite(earned) && earned > 0 ? Math.floor(earned) : 0,
    levels: Object.fromEntries(
      UPGRADE_IDS.map((id) => {
        const level = isRecord(levels) ? levels[id] : 0;
        return [id, Number.isInteger(level) ? Math.min(Math.max(level as number, 0), MAX_LEVEL) : 0];
      }),
    ) as unknown as Levels,
    paint: 'white',
  };
  const chosen = PAINTS.find(({ id }) => id === paint);
  return chosen && paintOpen(progress, chosen.id) ? { ...progress, paint: chosen.id } : progress;
}

const faster = (a: Times, b: Times): Times =>
  Object.fromEntries(
    MISSION_IDS.flatMap((id) => {
      const time = Math.min(a[id] ?? Infinity, b[id] ?? Infinity);
      return time === Infinity ? [] : [[id, time]];
    }),
  );

/** Includes what another tab has saved in the meantime. The paint of `mine` wins. */
export function withSaved(store: Store, mine: Progress): Progress {
  const other = loadProgress(store);
  return {
    best: faster(mine.best, other.best),
    hard: faster(mine.hard, other.hard),
    ...((mine.moonFuel ?? other.moonFuel) !== undefined && { moonFuel: Math.max(mine.moonFuel ?? 0, other.moonFuel ?? 0) }),
    earned: Math.max(mine.earned, other.earned),
    levels: Object.fromEntries(
      UPGRADE_IDS.map((id) => [id, Math.max(mine.levels[id], other.levels[id])]),
    ) as unknown as Levels,
    paint: mine.paint,
  };
}

/** Returns false if it was not saved: the browser refused, or a newer version of the game wrote it. */
export function storeProgress(store: Store, progress: Progress): boolean {
  if (Number(read(store)?.['version'] ?? VERSION) > VERSION) return false;
  try {
    store.setItem(KEY, JSON.stringify({ version: VERSION, ...progress }));
    return true;
  } catch {
    return false;
  }
}
