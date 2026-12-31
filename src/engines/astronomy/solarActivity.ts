import type { Vec3 } from '../coordinates/vec3';
import solarJson from './data/solar.json';

/*
 * Observed sunspot groups and solar flares (tools/solar). Times are days from 1 January
 * 1950 UTC, longitudes are Carrington longitudes. Nothing here is simulated or predicted:
 * outside the record there is no activity to show.
 */

const EPOCH_MS = Date.UTC(1950, 0, 1);
const DAY_MS = 86_400_000;
const MINUTES_PER_DAY = 1440;
const DEG = Math.PI / 180;
const COLUMNS = 6;
/** A group unseen for longer than this counts as a new one when its number returns. */
const LONGEST_GAP_DAYS = 4;
/** Groups are observed once a day, so each one fades in and out over a day. */
const FADE_DAYS = 1;
/** Before 1975 no satellite recorded flares continuously. */
const FIRST_FLARE_MS = Date.UTC(1975, 8, 1);

export const solarManifest = solarJson;
export const LAST_SPOT_MS = EPOCH_MS + solarJson.sunspots.lastDay * DAY_MS;

export interface SunspotGroup {
  readonly number: number;
  /** Whole spot area, millionths of the solar hemisphere. */
  readonly area: number;
  readonly longitudeDeg: number;
  readonly latitudeDeg: number;
  /** Typical east to west length of the group's class. 0 is a single spot. */
  readonly lengthDeg: number;
  /** How full of spots the middle is: 0 open, 1 intermediate, 2 compact. */
  readonly compactness: number;
  /** 0 when the source did not count them. */
  readonly spots: number;
}

export interface Flare {
  readonly startMs: number;
  readonly peakMs: number;
  /** When the X-rays have fallen halfway back, by NOAA's definition. */
  readonly endMs: number;
  /** GOES class, such as X2.3. */
  readonly size: string;
  /** Undefined when no place was reported. */
  readonly place?: { readonly latitudeDeg: number; readonly longitudeDeg: number };
}

interface Track {
  readonly start: number;
  readonly end: number;
  readonly rows: number[];
}

const wrap180 = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;

/** Peak flux of a GOES class in W/m²: X1 is 1e-4 and M1 is 1e-5. */
export function flareFlux(size: string): number {
  return Number(size.slice(1)) * (size.startsWith('X') ? 1e-4 : 1e-5);
}

/** Brightness from 0 to 1: a rise to the peak, then the decay that defines the end time. */
export function flareBrightness(flare: Flare, utcMs: number): number {
  const { startMs, peakMs, endMs } = flare;
  if (utcMs < startMs) return 0;
  if (utcMs < peakMs) return (utcMs - startMs) / (peakMs - startMs);
  const value = 0.5 ** ((utcMs - peakMs) / Math.max(endMs - peakMs, 60_000));
  return value < 0.02 ? 0 : value;
}

/** Unit vector in the Sun's own axes: x through longitude 0, y through the north pole. */
export function solarDirection(latitudeDeg: number, longitudeDeg: number): Vec3 {
  const cos = Math.cos(latitudeDeg * DEG);
  return [
    cos * Math.cos(longitudeDeg * DEG),
    Math.sin(latitudeDeg * DEG),
    -cos * Math.sin(longitudeDeg * DEG),
  ];
}

export type FlareRow = readonly [
  start: number,
  peak: number,
  end: number,
  size: string,
  latitude: number | null,
  longitude: number | null,
  region: number,
];

export class SolarActivity {
  readonly flares: readonly Flare[];
  private readonly rows: number;
  private readonly tracks: Track[] = [];
  private readonly longestTrack: number;
  private readonly longestFlareMs: number;

  constructor(
    private readonly values: Uint16Array,
    flares: readonly FlareRow[],
  ) {
    this.rows = values.length / COLUMNS;
    const open = new Map<number, Track & { end: number }>();
    for (let row = 0; row < this.rows; row++) {
      const time = this.time(row);
      const number = this.at(1, row);
      let track = open.get(number);
      if (!track || time - track.end > LONGEST_GAP_DAYS) {
        track = { start: time, end: time, rows: [] };
        open.set(number, track);
        this.tracks.push(track);
      }
      // Two stations can report one group at the same time; the first report stands.
      if (track.rows.length > 0 && time === track.end) continue;
      track.end = time;
      track.rows.push(row);
    }
    this.longestTrack = this.tracks.reduce((most, t) => Math.max(most, t.end - t.start), 0);

    const minute = MINUTES_PER_DAY / DAY_MS;
    this.flares = flares.map(([start, peak, end, size, latitudeDeg, longitudeDeg]) => ({
      startMs: EPOCH_MS + start / minute,
      peakMs: EPOCH_MS + peak / minute,
      endMs: EPOCH_MS + end / minute,
      size,
      ...(latitudeDeg !== null && longitudeDeg !== null && { place: { latitudeDeg, longitudeDeg } }),
    }));
    this.longestFlareMs = this.flares.reduce((most, f) => Math.max(most, f.endMs - f.startMs), 0);
  }

  private at(column: number, row: number): number {
    return this.values[column * this.rows + row] ?? 0;
  }

  private time(row: number): number {
    return this.at(0, row) / 2;
  }

  private group(row: number): SunspotGroup {
    const shape = this.at(5, row);
    return {
      number: this.at(1, row),
      area: this.at(2, row),
      longitudeDeg: this.at(3, row) / 100,
      latitudeDeg: this.at(4, row) / 100 - 90,
      lengthDeg: (shape >> 8) & 63,
      compactness: shape >> 14,
      spots: shape & 255,
    };
  }

  /** Groups at one moment, largest first, interpolated between daily observations. */
  groupsAt(utcMs: number): SunspotGroup[] {
    const time = (utcMs - EPOCH_MS) / DAY_MS;
    const groups: SunspotGroup[] = [];
    let low = 0;
    let high = this.tracks.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((this.tracks[middle]?.start ?? 0) <= time + FADE_DAYS) low = middle + 1;
      else high = middle;
    }
    const earliest = time - this.longestTrack - FADE_DAYS;
    for (let i = low - 1; i >= 0; i--) {
      const track = this.tracks[i];
      if (!track || track.start < earliest) break;
      const fade = 1 - Math.max(track.start - time, time - track.end, 0) / FADE_DAYS;
      if (fade <= 0) continue;
      const after = track.rows.findIndex((row) => this.time(row) > time);
      const next = track.rows[after === -1 ? track.rows.length - 1 : after] ?? 0;
      const previous = after > 0 ? (track.rows[after - 1] ?? next) : next;
      const a = this.group(previous);
      const b = this.group(next);
      const span = this.time(next) - this.time(previous);
      const t = span > 0 ? (time - this.time(previous)) / span : 0;
      const nearest = t < 0.5 ? a : b;
      groups.push({
        number: a.number,
        area: (a.area + (b.area - a.area) * t) * fade,
        longitudeDeg: a.longitudeDeg + wrap180(b.longitudeDeg - a.longitudeDeg) * t,
        latitudeDeg: a.latitudeDeg + (b.latitudeDeg - a.latitudeDeg) * t,
        lengthDeg: a.lengthDeg + (b.lengthDeg - a.lengthDeg) * t,
        compactness: nearest.compactness,
        spots: nearest.spots,
      });
    }
    return groups.sort((a, b) => b.area - a.area);
  }

  /** Index of the first flare that starts after a moment. */
  private flareAfter(utcMs: number): number {
    let low = 0;
    let high = this.flares.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((this.flares[middle]?.startMs ?? 0) <= utcMs) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** Flares still glowing at one moment, newest first. */
  flaresAt(utcMs: number): Flare[] {
    const active: Flare[] = [];
    // Six half-lives take a flare below the visible limit, and none is longer than its record.
    const earliest = utcMs - 6 * this.longestFlareMs;
    for (let i = this.flareAfter(utcMs) - 1; i >= 0; i--) {
      const flare = this.flares[i];
      if (!flare || flare.startMs < earliest) break;
      if (flareBrightness(flare, utcMs) > 0) active.push(flare);
    }
    return active;
  }

  /**
   * The nearest X-class flare with a known place that starts later (1) or earlier (-1).
   * A flare still in progress is skipped, so stepping back never returns to the same one.
   */
  strongFlare(utcMs: number, direction: 1 | -1): Flare | undefined {
    const first = this.flareAfter(utcMs);
    for (let i = direction === 1 ? first : first - 1; i >= 0; i += direction) {
      const flare = this.flares[i];
      if (!flare) return undefined;
      if (!flare.size.startsWith('X') || !flare.place || flare.startMs === utcMs) continue;
      if (direction === 1 || flareBrightness(flare, utcMs) === 0) return flare;
    }
    return undefined;
  }
}

export type SolarCoverage = 'complete' | 'no-flares' | 'none';

/** What the record holds for a date. */
export function solarCoverage(utcMs: number): SolarCoverage {
  if (utcMs > LAST_SPOT_MS + DAY_MS) return 'none';
  return utcMs < FIRST_FLARE_MS ? 'no-flares' : 'complete';
}

async function download(url: string, sha256: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Solar record download failed (${response.status})`);
  const data = await response.arrayBuffer();
  if (globalThis.crypto?.subtle) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
    const hex = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
    if (hex !== sha256) throw new Error('Solar record checksum does not match');
  }
  return data;
}

export async function loadSolarActivity(baseUrl: string): Promise<SolarActivity> {
  const { sunspots, flares } = solarManifest;
  const [spots, list] = await Promise.all([
    download(`${baseUrl}${sunspots.file}`, sunspots.sha256),
    download(`${baseUrl}${flares.file}`, flares.sha256),
  ]);
  return new SolarActivity(
    new Uint16Array(spots),
    JSON.parse(new TextDecoder().decode(list)) as FlareRow[],
  );
}
