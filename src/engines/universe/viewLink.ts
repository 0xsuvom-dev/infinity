import { manifest } from '../astronomy/ephemeris';
import { MAX_DISTANCE_KM } from '../camera/orbitCamera';
import { CRAFT_ID, isFocusId, type FocusId } from '../missions/craft';
import { SUPPORTED_RANGE_MS } from '../time/time';

/** Everything needed to reproduce a view. */
export interface View {
  body: FocusId;
  utcMs: number;
  yaw: number;
  pitch: number;
  distanceKm: number;
  map: boolean;
  /** Above 1 in a telescope view. */
  magnification?: number;
}

const MAX_MAGNIFICATION = 100;

const VERSION = '1';

/** Encodes a view as a URL fragment, which browsers never send to the server. */
export function encodeView(view: View): string {
  const { magnification = 1 } = view;
  return new URLSearchParams({
    v: VERSION,
    data: manifest.version,
    body: view.body,
    t: new Date(view.utcMs).toISOString(),
    yaw: (((view.yaw % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).toFixed(6),
    pitch: view.pitch.toFixed(6),
    km: view.distanceKm.toPrecision(7),
    scale: view.map ? 'map' : 'true',
    ...(magnification > 1 && { zoom: magnification.toFixed(2) }),
  }).toString();
}

export type ParsedView = { view: View; sameDataset: boolean };

/** Parses untrusted input. Returns null unless every field is present and in range. */
export function parseView(fragment: string): ParsedView | null {
  if (fragment.length > 500) return null;
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  if (params.get('v') !== VERSION) return null;

  const number = (key: string, min: number, max: number): number | null => {
    const text = params.get(key);
    if (text === null || !/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(text)) return null;
    const value = Number(text);
    return value >= min && value <= max ? value : null;
  };
  const body = params.get('body');
  const time = params.get('t') ?? '';
  const utcMs = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/.test(time) ? Date.parse(time) : NaN;
  const yaw = number('yaw', -7, 7);
  const pitch = number('pitch', -Math.PI / 2, Math.PI / 2);
  const distanceKm = number('km', body === CRAFT_ID ? 0.004 : 1000, MAX_DISTANCE_KM);
  // Links made before telescope views have no zoom.
  const magnification = params.has('zoom') ? number('zoom', 1, MAX_MAGNIFICATION) : 1;
  const scale = params.get('scale');
  if (
    !isFocusId(body) ||
    !(utcMs >= SUPPORTED_RANGE_MS.min && utcMs <= SUPPORTED_RANGE_MS.max) ||
    yaw === null || pitch === null || distanceKm === null ||
    magnification === null ||
    (scale !== 'map' && scale !== 'true')
  ) {
    return null;
  }
  return {
    view: { body, utcMs, yaw, pitch, distanceKm, map: scale === 'map', magnification },
    sameDataset: params.get('data') === manifest.version,
  };
}
