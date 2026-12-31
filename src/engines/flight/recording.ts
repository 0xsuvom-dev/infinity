import { add, normalize, scale, subtract, type Vec3 } from '../coordinates/vec3';
import type { Flight } from './flight';
import type { MissionId } from './missions';

/*
 * The path of one flight: snapshots at short intervals, joined by curves that match position and
 * velocity at both ends. Unlike a log of key presses, it stays true when the ship or the physics
 * change later.
 */

export interface Sample {
  /** Seconds of play since the start. */
  readonly time: number;
  /** Km and km/s, from the centre of the mission's body. */
  readonly position: Vec3;
  readonly velocity: Vec3;
  readonly forward: Vec3;
  readonly up: Vec3;
  readonly yawRate: number;
  readonly boosting: boolean;
}

export interface Recording {
  readonly samples: readonly Sample[];
  /** When each gate was passed, in seconds of play. */
  readonly gateTimes: readonly number[];
}

export const SAMPLE_SECONDS = 0.2;

export const secondsOf = ({ samples }: Recording): number => samples.at(-1)?.time ?? 0;

/** Adds the flight's present state to `samples` when it is time for another, or when it is over. */
export function record(samples: Sample[], flight: Flight): void {
  const last = samples.at(-1);
  const over = flight.phase === 'won' || flight.phase === 'lost';
  if (last && !(flight.elapsed - last.time >= SAMPLE_SECONDS || (over && flight.elapsed > last.time))) return;
  const { elapsed: time, position, velocity, forward, up, yawRate, boosting } = flight;
  samples.push({ time, position, velocity, forward, up, yawRate, boosting });
}

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(subtract(b, a), t));

/** The recorded state at any time. `timeScale` is the mission's. Undefined without samples. */
export function sampleAt({ samples }: Recording, time: number, timeScale: number): Sample | undefined {
  let low = 0;
  let high = samples.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((samples[middle]?.time ?? 0) <= time) low = middle;
    else high = middle;
  }
  const a = samples[low];
  const b = samples[high];
  if (!a || !b || time <= a.time) return a;
  if (time >= b.time) return b;
  const span = b.time - a.time;
  const t = (time - a.time) / span;
  const seconds = span * timeScale;
  // Cubic Hermite curve.
  const [t2, t3] = [t * t, t * t * t];
  const travelled = add(
    scale(subtract(b.position, a.position), 3 * t2 - 2 * t3),
    scale(add(scale(a.velocity, t3 - 2 * t2 + t), scale(b.velocity, t3 - t2)), seconds),
  );
  return {
    time,
    position: add(a.position, travelled),
    velocity: mix(a.velocity, b.velocity, t),
    forward: normalize(mix(a.forward, b.forward, t)),
    up: normalize(mix(a.up, b.up, t)),
    yawRate: a.yawRate + (b.yawRate - a.yawRate) * t,
    boosting: a.boosting,
  };
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const VERSION = 1;
const COLUMNS = 15;
const MAX_ROWS = 1000;
const keyOf = (id: MissionId, hard: boolean) => `infinity.run.${id}${hard ? '.hard' : ''}`;

const round = (value: number, digits: number) => Number(value.toFixed(digits));

const isNumbers = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((n) => typeof n === 'number' && Number.isFinite(n));

function read(store: Store, key: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(store.getItem(key) ?? 'null');
    if (typeof value === 'object' && value !== null) return value as Record<string, unknown>;
  } catch {
    // Damaged or blocked storage counts as empty.
  }
  return undefined;
}

export function loadRun(store: Store, id: MissionId, hard: boolean): Recording | undefined {
  const saved = read(store, keyOf(id, hard));
  if (saved?.['version'] !== VERSION) return undefined;
  const { rows, gateTimes } = saved;
  if (!isNumbers(rows) || !isNumbers(gateTimes)) return undefined;
  const count = rows.length / COLUMNS;
  if (!Number.isInteger(count) || count < 2 || count > MAX_ROWS) return undefined;
  const samples: Sample[] = [];
  for (let i = 0; i < rows.length; i += COLUMNS) {
    const at = (column: number) => rows[i + column] ?? 0;
    const vector = (column: number): Vec3 => [at(column), at(column + 1), at(column + 2)];
    const time = at(0);
    if (time <= (samples.at(-1)?.time ?? -1)) return undefined;
    samples.push({
      time, position: vector(1), velocity: vector(4), forward: normalize(vector(7)), up: normalize(vector(10)),
      yawRate: at(13), boosting: at(14) === 1,
    });
  }
  return { samples, gateTimes };
}

/** Keeps the run if it is the fastest one saved. Returns false if the browser refused. */
export function storeRun(store: Store, id: MissionId, hard: boolean, run: Recording): boolean {
  const key = keyOf(id, hard);
  if (Number(read(store, key)?.['version'] ?? VERSION) > VERSION) return false;
  const saved = loadRun(store, id, hard);
  if (saved && secondsOf(saved) <= secondsOf(run)) return true;
  const vector = (v: Vec3, digits: number) => v.map((n) => round(n, digits));
  const rows = run.samples.flatMap(({ time, position, velocity, forward, up, yawRate, boosting }) => [
    round(time, 4), ...vector(position, 2), ...vector(velocity, 4), ...vector(forward, 4), ...vector(up, 4),
    round(yawRate, 3), Number(boosting),
  ]);
  try {
    store.setItem(key, JSON.stringify({ version: VERSION, gateTimes: run.gateTimes.map((t) => round(t, 3)), rows }));
    return true;
  } catch {
    return false;
  }
}
