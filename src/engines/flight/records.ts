import { starsFor, type Stars } from './flight';
import { MISSION_IDS, missionById, type MissionId } from './missions';

/** Best time of each mission, in seconds. */
export type Records = Readonly<Partial<Record<MissionId, number>>>;

const KEY = 'infinity.flights';
const VERSION = 1;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

interface Saved {
  readonly version: number;
  readonly best: Readonly<Record<string, unknown>>;
}

function read(store: Store): Saved | undefined {
  try {
    const value = JSON.parse(store.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    if (value && typeof value.version === 'number' && typeof value.best === 'object' && value.best) {
      return { version: value.version, best: value.best };
    }
  } catch {
    // Damaged or blocked storage counts as empty.
  }
  return undefined;
}

export function loadRecords(store: Store): Records {
  const saved = read(store);
  if (saved?.version !== VERSION) return {};
  return Object.fromEntries(
    MISSION_IDS.flatMap((id) => {
      const best = saved.best[id];
      return typeof best === 'number' && best > 0 && best <= missionById(id).limit ? [[id, best]] : [];
    }),
  );
}

/** Keeps the better time of each mission, also from other tabs. Returns false if it was not saved. */
export function storeRecords(store: Store, records: Records): boolean {
  if ((read(store)?.version ?? VERSION) > VERSION) return false;
  const best: Partial<Record<MissionId, number>> = { ...loadRecords(store) };
  for (const id of MISSION_IDS) {
    const time = records[id];
    if (time !== undefined) best[id] = Math.min(time, best[id] ?? Infinity);
  }
  try {
    store.setItem(KEY, JSON.stringify({ version: VERSION, best }));
    return true;
  } catch {
    return false;
  }
}

export const starsOf = (records: Records, id: MissionId): Stars | 0 => {
  const best = records[id];
  return best === undefined ? 0 : starsFor(missionById(id), best);
};

export const totalStars = (records: Records): number =>
  MISSION_IDS.reduce((sum, id) => sum + starsOf(records, id), 0);
export const MAX_STARS = MISSION_IDS.length * 3;
