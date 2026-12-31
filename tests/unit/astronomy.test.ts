import { describe, expect, it } from 'vitest';
import { bodyPositions, moonGeocentric } from '../../src/engines/astronomy/ephemeris';
import { solveKepler } from '../../src/engines/astronomy/kepler';
import { distance, length, type Vec3 } from '../../src/engines/coordinates/vec3';
import fixture from '../fixtures/horizons-earth-moon.json';

const angleDeg = (a: Vec3, b: Vec3): number => {
  const cross = Math.hypot(
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  );
  return (Math.atan2(cross, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) * 180) / Math.PI;
};

describe('solveKepler', () => {
  it.each([0, 0.0167, 0.5, 0.9, 0.99])('satisfies M = E - e sin E for e = %f', (e) => {
    for (let m = -3.1; m <= 3.1; m += 0.1) {
      const anomaly = solveKepler(m, e);
      expect(anomaly - e * Math.sin(anomaly)).toBeCloseTo(m, 11);
    }
  });

  it('rejects open orbits', () => {
    expect(() => solveKepler(1, 1)).toThrow(RangeError);
  });
});

describe('approximate ephemeris against JPL Horizons DE441', () => {
  // Limits sit just above the published accuracy of each model; see docs/DATA_SOURCES.md.
  it.each(fixture.samples)('JD $jdTdb', ({ jdTdb, earthHeliocentric, moonGeocentric: moonRef }) => {
    const { earth, moon } = bodyPositions(jdTdb);
    const earthRef = earthHeliocentric as unknown as Vec3;
    expect(angleDeg(earth, earthRef) * 3600).toBeLessThan(20);
    expect(Math.abs(length(earth) - length(earthRef))).toBeLessThan(8000);

    const reference = moonRef as unknown as Vec3;
    const model = moonGeocentric(jdTdb);
    expect(angleDeg(model, reference)).toBeLessThan(0.3);
    expect(Math.abs(length(model) - length(reference))).toBeLessThan(1200);
    expect(distance(moon, earth)).toBeCloseTo(length(model), 3);
  });
});
