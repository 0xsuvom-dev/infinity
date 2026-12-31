import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODIES } from '../../src/engines/astronomy/bodies';
import { AU_KM } from '../../src/engines/coordinates/mapScale';
import {
  adaptExposure,
  exposureFor,
  irradiance,
  SUN_RADIANCE,
  sunDiscLevel,
  sunlightLevel,
} from '../../src/engines/rendering/exposure';
import manifest from '../../src/engines/rendering/data/textures.json';
import {
  DEFAULT_PRESET,
  loadQuality,
  presetOf,
  PRESETS,
  storeQuality,
} from '../../src/engines/rendering/quality';
import { ringOpticalDepth } from '../../src/engines/rendering/rings';

describe('exposure', () => {
  it('follows the inverse-square law', () => {
    expect(irradiance(AU_KM)).toBe(1);
    expect(irradiance(30 * AU_KM)).toBeCloseTo(1 / 900, 10);
  });

  it('shows every focused body at the same average brightness', () => {
    for (const [id, au] of [['mercury', 0.387], ['moon', 1], ['neptune', 30.07]] as const) {
      const level = sunlightLevel(id, au * AU_KM, exposureFor(id, au * AU_KM), 0);
      expect(level * (BODIES[id].geometricAlbedo ?? 0)).toBeCloseTo(0.6, 6);
    }
  });

  it('keeps true contrast between bodies seen together', () => {
    const exposure = exposureFor('earth', AU_KM);
    expect(sunlightLevel('moon', AU_KM, exposure, 0)).toBe(sunlightLevel('earth', AU_KM, exposure, 0));
  });

  it('limits the Sun to what the buffer and bloom can hold', () => {
    expect(SUN_RADIANCE).toBeGreaterThan(46_000);
    expect(sunDiscLevel(exposureFor('earth', AU_KM), 0)).toBeLessThanOrEqual(40);
    expect(sunDiscLevel(exposureFor('sun', 0), 0)).toBeLessThan(3);
  });

  it('adapts equally at any frame rate', () => {
    const once = adaptExposure(1, 100, 0.5);
    let many = 1;
    for (let i = 0; i < 50; i++) many = adaptExposure(many, 100, 0.01);
    expect(many).toBeCloseTo(once, 8);
    expect(adaptExposure(1, 100, 10)).toBeCloseTo(100, 6);
  });
});

describe('graphics settings', () => {
  const store = (value: string | null) => ({ getItem: () => value });

  it('restores stored settings and recognizes presets', () => {
    let saved = '';
    storeQuality({ setItem: (_, value) => (saved = value) }, PRESETS.low);
    expect(presetOf(loadQuality(store(saved)))).toBe('low');
    expect(presetOf({ ...PRESETS.low, bloom: true })).toBeUndefined();
  });

  it.each([null, 'not json', '{}', '{"pixelRatio":99,"textureWidth":4096,"bloom":true,"atmosphereSteps":16}'])(
    'falls back to the default for %s',
    (value) => expect(presetOf(loadQuality(store(value)))).toBe(DEFAULT_PRESET),
  );
});

describe('Saturn ring profile', () => {
  it('has the rings and gaps of the NASA fact sheet', () => {
    // Mean opacity over 1,000 km, well inside each region.
    const mean = (center: number): number => {
      let sum = 0;
      for (let r = center - 500; r <= center + 500; r += 20) sum += ringOpticalDepth(r);
      return sum / 51;
    };
    expect(mean(80_000)).toBeLessThan(0.35); // C ring
    expect(mean(105_000)).toBeGreaterThan(1); // B ring
    expect(mean(119_500)).toBeLessThan(0.25); // Cassini Division
    expect(mean(128_000)).toBeGreaterThan(0.4); // A ring
    expect(mean(128_000)).toBeLessThan(1);
    expect(ringOpticalDepth(133_580)).toBeLessThan(0.05); // Encke Gap
    expect(mean(138_500)).toBeLessThan(0.05); // beyond the A ring
    expect(ringOpticalDepth(60_000)).toBe(0);
  });
});

describe('texture files', () => {
  it('match their recorded checksums', () => {
    for (const [name, { files }] of Object.entries(manifest.maps)) {
      for (const [width, { sha256 }] of Object.entries(files)) {
        const data = readFileSync(`public/data/textures/${name}-${width}.jpg`);
        expect(createHash('sha256').update(data).digest('hex'), `${name}-${width}`).toBe(sha256);
      }
    }
  });
});
