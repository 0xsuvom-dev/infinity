import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODIES, BODY_IDS, type BodyId } from '../../src/engines/astronomy/bodies';
import { manifest } from '../../src/engines/astronomy/ephemeris';
import { writeOsculatingOrbit } from '../../src/engines/astronomy/orbits';
import { orientation } from '../../src/engines/astronomy/orientation';
import { cross, distance, dot, length, scale, type Vec3 } from '../../src/engines/coordinates/vec3';
import { J2000_JD } from '../../src/engines/time/time';
import fixture from '../fixtures/horizons.json';
import rotation from '../fixtures/rotation.json';
import { testEphemeris as eph } from './testEphemeris';

const DEG = Math.PI / 180;
const asVec3 = (v: number[]): Vec3 => v as unknown as Vec3;

describe('ephemeris', () => {
  it('ships the file described by the manifest', () => {
    const hash = createHash('sha256').update(readFileSync(`public/${manifest.file}`)).digest('hex');
    expect(hash).toBe(manifest.sha256);
  });

  it.each(Object.entries(fixture.heliocentric))('%s matches JPL Horizons', (name, samples) => {
    const id = name as BodyId;
    for (const { jdTdb, positionKm, velocityKmS } of samples) {
      const { position, velocity } = eph.state(id, jdTdb);
      expect(distance(position, asVec3(positionKm))).toBeLessThan(6);
      expect(distance(velocity, asVec3(velocityKmS))).toBeLessThan(1e-4);
    }
  });

  it('Moon relative to Earth matches JPL Horizons within 1 km', () => {
    for (const { jdTdb, positionKm } of fixture.moonGeocentric) {
      expect(distance(eph.moonFromEarth(jdTdb).position, asVec3(positionKm))).toBeLessThan(1);
    }
  });

  it('is continuous where segments meet', () => {
    for (const id of BODY_IDS) {
      const boundary = manifest.startJd + 1024 * 20;
      const jump = distance(eph.position(id, boundary - 1e-9), eph.position(id, boundary + 1e-9));
      expect(jump).toBeLessThan(15);
    }
  });

  it('evaluates all bodies consistently', () => {
    const all = eph.allStates(2_460_000.5);
    for (const id of BODY_IDS) {
      expect(distance(all[id].position, eph.position(id, 2_460_000.5))).toBeLessThan(1e-3);
    }
  });

  it('rejects dates outside its coverage', () => {
    expect(() => eph.position('earth', 2_400_000.5)).toThrow(RangeError);
    expect(() => eph.position('earth', Number.NaN)).toThrow(RangeError);
  });
});

describe('osculating orbits', () => {
  it('starts at the body and keeps the vis-viva semi-major axis', () => {
    for (const id of BODY_IDS) {
      if (id === 'sun' || id === 'moon') continue;
      const state = eph.state(id, J2000_JD);
      const points = new Float64Array(360 * 3);
      expect(writeOsculatingOrbit(points, state, BODIES.sun.gmKm3S2 + BODIES[id].gmKm3S2)).toBe(true);
      const at = (i: number): Vec3 => asVec3([...points.subarray(i * 3, i * 3 + 3)]);
      expect(distance(at(0), state.position) / length(state.position)).toBeLessThan(1e-9);
      // The mean of opposite radii about the focus is the semi-major axis.
      const a = (length(at(0)) + length(at(180))) / 2;
      const periodDays =
        (2 * Math.PI * Math.sqrt(a ** 3 / BODIES.sun.gmKm3S2)) / 86_400;
      expect(periodDays / (BODIES[id].orbitalPeriodDays ?? 0)).toBeCloseTo(1, 1);
    }
  });

  it('declines open trajectories', () => {
    const escaping = { position: [7000, 0, 0] as Vec3, velocity: [0, 20, 0] as Vec3 };
    expect(writeOsculatingOrbit(new Float64Array(9), escaping, 398_600)).toBe(false);
  });
});

describe('physical data', () => {
  it('gives the expected axial tilts', () => {
    const tilt = (id: BodyId): number => {
      const { position: p, velocity: v } = eph.state(id, J2000_JD);
      const h: Vec3 = [p[1] * v[2] - p[2] * v[1], p[2] * v[0] - p[0] * v[2], p[0] * v[1] - p[1] * v[0]];
      return (Math.acos(dot(orientation(id, J2000_JD).pole, h) / length(h)) * 180) / Math.PI;
    };
    expect(tilt('earth')).toBeCloseTo(23.44, 1);
    expect(tilt('mars')).toBeCloseTo(25.19, 1);
    expect(tilt('saturn')).toBeCloseTo(26.73, 1);
    // IAU north for Uranus is the pole north of the ecliptic side, so its spin is retrograde.
    expect(tilt('uranus')).toBeCloseTo(82.23, 1);
    expect(BODIES.uranus.rotationPeriodDays).toBeLessThan(0);
  });

  it('turns every body to the longitude Horizons gives', () => {
    const report: Record<string, number> = {};
    for (const [name, samples] of Object.entries(rotation.subSolar)) {
      const id = name as BodyId;
      let worst = 0;
      for (const { jdTt, longitudeDeg, latitudeDeg, lightMinutes } of samples) {
        const jd = jdTt - lightMinutes / 1440;
        const { pole, primeMeridian } = orientation(id, jd);
        const toSun = scale(eph.state(id, jd).position, -1);
        const east = cross(pole, primeMeridian);
        const longitude = Math.atan2(dot(toSun, east), dot(toSun, primeMeridian)) / DEG;
        const centric = Math.asin(dot(toSun, pole) / length(toSun));
        const latitude = Math.atan(Math.tan(centric) / BODIES[id].polarRatio ** 2) / DEG;
        const turn = ((longitude - longitudeDeg + 540) % 360 + 360) % 360 - 180;
        worst = Math.max(worst, Math.abs(turn), Math.abs(latitude - latitudeDeg));
      }
      report[id] = worst;
    }
    const { earth, ...others } = report;
    // Horizons uses Earth's measured rotation; the game uses the IAU average rate.
    expect(earth).toBeLessThan(0.2);
    for (const [id, error] of Object.entries(others)) expect(error, id).toBeLessThan(0.01);
  });

  it('derives mass and radius', () => {
    expect(BODIES.earth.massKg / 5.9722e24).toBeCloseTo(1, 3);
    expect(BODIES.earth.radiusKm).toBeCloseTo(6371, 0);
    expect(BODIES.jupiter.radiusKm).toBeCloseTo(69_911, -1);
  });
});
