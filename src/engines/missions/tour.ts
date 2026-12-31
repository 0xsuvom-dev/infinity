import type { BodyId } from '../astronomy/bodies';
import { MOMENTS } from './voyager2';

/*
 * The tour plays the real mission with a time rate that follows the distance to the nearest
 * encounter: years pass in seconds between planets and minutes pass in seconds beside them.
 */

const DAY_MS = 86_400_000;
const STOPS = MOMENTS.filter((moment) => moment.planet);
const EASING_SECONDS = 2.4;
const SLOWEST_RATE = 300;
const FASTEST_RATE = 60 * 86_400;
const CLOSE_UP_MS = 4 * DAY_MS;
/** One minute after the first stored position. */
export const TOUR_START_MS = Date.UTC(1977, 7, 20, 15, 33);
export const TOUR_END_MS = Date.UTC(1990, 5, 1);

const nearestStop = (utcMs: number) =>
  STOPS.reduce((best, stop) =>
    Math.abs(stop.utcMs - utcMs) < Math.abs(best.utcMs - utcMs) ? stop : best,
  );

/** Simulated seconds per real second. */
export function tourRate(utcMs: number): number {
  const seconds = Math.abs(nearestStop(utcMs).utcMs - utcMs) / 1000;
  return Math.min(Math.max(seconds / EASING_SECONDS, SLOWEST_RATE), FASTEST_RATE);
}

export interface TourShot {
  /** `planet` flies beside the spacecraft at an encounter; `journey` shows the whole path. */
  readonly view: 'planet' | 'journey';
  readonly planet: BodyId;
  readonly caption: string;
}

export function tourShot(utcMs: number): TourShot {
  const near = nearestStop(utcMs);
  if (near.planet && Math.abs(near.utcMs - utcMs) < CLOSE_UP_MS) {
    return { view: 'planet', planet: near.planet, caption: `${near.title}. ${near.detail}` };
  }
  const next = STOPS.find((stop) => stop.utcMs > utcMs);
  return next?.planet
    ? { view: 'journey', planet: next.planet, caption: `On the way to ${next.title}` }
    : { view: 'journey', planet: 'neptune', caption: 'Leaving the planets behind' };
}
