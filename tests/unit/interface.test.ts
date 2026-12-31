import { describe, expect, it } from 'vitest';
import { BODIES } from '../../src/engines/astronomy/bodies';
import { GUIDE_DONE, loadGuideStep, nextGuideStep, storeGuideDone } from '../../src/engines/universe/guide';
import { INTRO } from '../../src/components/intro';
import { formatDistance, formatUtc, toCelsius } from '../../src/utilities/format';

const ratio = (id: keyof typeof BODIES) => BODIES[id].radiusKm / BODIES.earth.radiusKm;

describe('first-minute guide', () => {
  it('moves on only for the action it asks for', () => {
    expect(nextGuideStep(0, 'zoom')).toBe(0);
    expect(nextGuideStep(0, 'turn')).toBe(1);
    expect(nextGuideStep(1, 'zoom')).toBe(2);
    expect(nextGuideStep(2, 'pick')).toBe(3);
    expect(nextGuideStep(GUIDE_DONE, 'turn')).toBe(GUIDE_DONE);
  });

  it('is remembered, and survives blocked storage', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    } as unknown as Storage;
    expect(loadGuideStep(storage)).toBe(0);
    storeGuideDone(storage);
    expect(loadGuideStep(storage)).toBe(GUIDE_DONE);
    const blocked = new Proxy({} as Storage, { get: () => { throw new Error('blocked'); } });
    expect(loadGuideStep(blocked)).toBe(0);
    expect(() => storeGuideDone(blocked)).not.toThrow();
  });
});

describe('plain wording', () => {
  it('states numbers that follow from the data', () => {
    expect(INTRO.sun).toContain(`About ${Math.round(ratio('sun'))} Earths`);
    expect(Math.round(ratio('jupiter'))).toBe(11);
    expect(ratio('mars')).toBeCloseTo(0.53, 1);
    expect(INTRO.mercury).toContain(`${Math.round(BODIES.mercury.orbitalPeriodDays ?? 0)} days`);
    const years = Math.round((BODIES.neptune.orbitalPeriodDays ?? 0) / 365.25);
    expect(INTRO.neptune).toContain(`${years} Earth years`);
  });

  it('formats dates, distances and temperatures for everyone', () => {
    expect(formatUtc(Date.UTC(2026, 7, 2, 7, 5, 9))).toBe('2 Aug 2026, 07:05:09 UTC');
    expect(formatDistance(384_400)).toBe('384,400 km');
    expect(formatDistance(149_597_871)).toBe('149.6 million km');
    expect(formatDistance(4_495_000_000)).toBe('4.495 billion km');
    expect(toCelsius('95 to 390 K at equator')).toBe('−178 to 117 °C');
    expect(toCelsius('5,772 K effective')).toBe('5,499 °C');
    expect(toCelsius('165 K at 1 bar')).toBe('−108 °C');
  });
});
