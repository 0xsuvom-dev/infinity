import { describe, expect, it } from 'vitest';
import { loadSavedViews, storeSavedViews } from '../../src/engines/universe/savedViews';
import { encodeView, parseView, type View } from '../../src/engines/universe/viewLink';
import {
  formatCountdown,
  formatLightTime,
  formatMass,
  formatPeriod,
} from '../../src/utilities/format';

const view: View = {
  body: 'saturn',
  utcMs: Date.UTC(2004, 6, 1, 2, 48),
  yaw: -1.25,
  pitch: 0.4,
  distanceKm: 271_234.5,
  map: false,
};
const link = encodeView(view);
const change = (key: string, value: string): string => {
  const params = new URLSearchParams(link);
  params.set(key, value);
  return params.toString();
};

describe('view links', () => {
  it('round-trips a view', () => {
    const parsed = parseView(`#${link}`);
    expect(parsed?.sameDataset).toBe(true);
    expect(parsed?.view).toMatchObject({ body: 'saturn', utcMs: view.utcMs, pitch: 0.4, map: false });
    expect(parsed?.view.distanceKm).toBeCloseTo(view.distanceKm, 0);
    // Yaw is normalized to 0 to 2 pi.
    expect(parsed?.view.yaw).toBeCloseTo(view.yaw + 2 * Math.PI, 3);
  });

  it.each([
    ['', 'empty'],
    [change('v', '2'), 'unknown version'],
    [change('body', '__proto__'), 'unknown body'],
    [change('t', '1066-10-14T00:00:00Z'), 'date out of range'],
    [change('t', '2026-13-45T00:00:00Z'), 'impossible date'],
    [change('km', 'Infinity'), 'infinite distance'],
    [change('km', '1'), 'distance too small'],
    [change('yaw', 'NaN'), 'NaN angle'],
    [change('pitch', ''), 'blank angle'],
    [change('scale', '<script>'), 'unknown scale'],
    [change('zoom', '1e9'), 'magnification too large'],
    [`${link}${'&x=1'.repeat(200)}`, 'too long'],
  ])('rejects %# (%s)', (fragment) => {
    expect(parseView(fragment)).toBeNull();
  });

  it('keeps a telescope view, and reads older links without one', () => {
    expect(parseView(encodeView({ ...view, magnification: 12.5 }))?.view.magnification).toBe(12.5);
    expect(parseView(link)?.view.magnification).toBe(1);
  });

  it('flags a different dataset', () => {
    expect(parseView(change('data', 'older'))?.sameDataset).toBe(false);
  });
});

describe('saved views', () => {
  const memory = (initial: string | null = null) => {
    let value = initial;
    return { getItem: () => value, setItem: (_: string, v: string) => void (value = v) };
  };

  it('stores and reloads', () => {
    const store = memory();
    const views = [{ id: 'a', name: 'Cassini arrival', link }];
    expect(storeSavedViews(store, views)).toBe(true);
    expect(loadSavedViews(store)).toEqual(views);
  });

  it('survives damaged storage', () => {
    expect(loadSavedViews(memory('{not json'))).toEqual([]);
    expect(loadSavedViews(memory('{"a":1}'))).toEqual([]);
    const mixed = JSON.stringify([{ id: 'a', name: 'ok', link }, null, { id: 1 }, { id: 'b', name: 'x', link: 'bad' }]);
    expect(loadSavedViews(memory(mixed))).toHaveLength(1);
  });

  it('reports a refused write', () => {
    const full = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    expect(storeSavedViews(full, [])).toBe(false);
  });
});

it('formats values', () => {
  expect(formatMass(5.9722e24)).toBe('5.972 × 10²⁴ kg');
  expect(formatPeriod(-0.718)).toBe('17.23 hours');
  expect(formatPeriod(60189)).toBe('164.8 years');
  expect(formatLightTime(4.5e9)).toBe('4 h 10 min');
  expect(formatCountdown(86_400_000 * 43, 0)).toBe('in 43 days');
  expect(formatCountdown(0, 3_600_000)).toBe('1 hour ago');
});
