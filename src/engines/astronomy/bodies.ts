import physical from './data/physical.json';

export const BODY_IDS = [
  'sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune',
] as const;
export type BodyId = (typeof BODY_IDS)[number];

/** CODATA 2018 gravitational constant, km^3 kg^-1 s^-2. */
const G = 6.6743e-20;

interface Details {
  name: string;
  classification: string;
  /** Sidereal orbital period, days. */
  orbitalPeriodDays?: number;
  temperature: string;
  atmosphere: string;
  /** Fraction of light reflected at full phase. The Sun has none. */
  geometricAlbedo?: number;
  /** Representative colour, for the orbit line and until a texture loads. Not a measurement. */
  color: string;
}

/** Orbital period, temperature, atmosphere and albedo: NASA NSSDCA fact sheets. */
const DETAILS: Readonly<Record<BodyId, Details>> = {
  sun: {
    name: 'Sun',
    classification: 'Star, G2V',
    temperature: '5,772 K effective',
    atmosphere: 'H 91.0%, He 8.9%',
    color: '#fff1d6',
  },
  mercury: {
    name: 'Mercury',
    classification: 'Terrestrial planet',
    orbitalPeriodDays: 87.969,
    temperature: '440 K average',
    atmosphere: 'Trace exosphere only',
    geometricAlbedo: 0.142,
    color: '#8f8a86',
  },
  venus: {
    name: 'Venus',
    classification: 'Terrestrial planet',
    orbitalPeriodDays: 224.701,
    temperature: '737 K average',
    atmosphere: 'CO₂ 96.5%, N₂ 3.5%',
    geometricAlbedo: 0.689,
    color: '#eee0bd',
  },
  earth: {
    name: 'Earth',
    classification: 'Terrestrial planet',
    orbitalPeriodDays: 365.256,
    temperature: '288 K average',
    atmosphere: 'N₂ 78.1%, O₂ 20.9%',
    geometricAlbedo: 0.434,
    color: '#4f86b8',
  },
  moon: {
    name: 'Moon',
    classification: 'Natural satellite of Earth',
    orbitalPeriodDays: 27.3217,
    temperature: '95 to 390 K at equator',
    atmosphere: 'Trace exosphere only',
    geometricAlbedo: 0.12,
    color: '#a7a39c',
  },
  mars: {
    name: 'Mars',
    classification: 'Terrestrial planet',
    orbitalPeriodDays: 686.98,
    temperature: '214 K average',
    atmosphere: 'CO₂ 95.1%, N₂ 2.6%',
    geometricAlbedo: 0.17,
    color: '#b86f4c',
  },
  jupiter: {
    name: 'Jupiter',
    classification: 'Gas giant',
    orbitalPeriodDays: 4332.589,
    temperature: '165 K at 1 bar',
    atmosphere: 'H₂ 89.8%, He 10.2%',
    geometricAlbedo: 0.538,
    color: '#c9a888',
  },
  saturn: {
    name: 'Saturn',
    classification: 'Gas giant',
    orbitalPeriodDays: 10755.699,
    temperature: '134 K at 1 bar',
    atmosphere: 'H₂ 96.3%, He 3.3%',
    geometricAlbedo: 0.499,
    color: '#d8c392',
  },
  uranus: {
    name: 'Uranus',
    classification: 'Ice giant',
    orbitalPeriodDays: 30685.4,
    temperature: '76 K at 1 bar',
    atmosphere: 'H₂ 82.5%, He 15.2%',
    geometricAlbedo: 0.488,
    color: '#a5cfd4',
  },
  neptune: {
    name: 'Neptune',
    classification: 'Ice giant',
    orbitalPeriodDays: 60189.018,
    temperature: '72 K at 1 bar',
    atmosphere: 'H₂ 80.0%, He 19.0%',
    geometricAlbedo: 0.442,
    color: '#5f82c9',
  },
};

export interface Body extends Details {
  readonly id: BodyId;
  /** Volumetric mean radius, km. */
  readonly radiusKm: number;
  /** Polar radius divided by equatorial radius. */
  readonly polarRatio: number;
  /** Gravitational parameter GM, km^3/s^2. */
  readonly gmKm3S2: number;
  readonly massKg: number;
  /** Sidereal rotation period in days; negative is retrograde. */
  readonly rotationPeriodDays: number;
  /** North pole at J2000, degrees, and its rate per Julian century. */
  readonly poleRaDeg: readonly number[];
  readonly poleDecDeg: readonly number[];
  /** Prime meridian: degrees at J2000, per day, and per day squared. */
  readonly primeMeridianDeg: readonly number[];
  /** Periodic terms: [RA, Dec, prime meridian amplitude, angle, rate per century], degrees. */
  readonly nutation: readonly (readonly number[])[];
}

function createBody(id: BodyId): Body {
  const data = physical.bodies[id];
  return {
    ...DETAILS[id],
    id,
    radiusKm: Math.cbrt(data.equatorialRadiusKm ** 2 * data.polarRadiusKm),
    polarRatio: data.polarRadiusKm / data.equatorialRadiusKm,
    gmKm3S2: data.gmKm3S2,
    massKg: data.gmKm3S2 / G,
    rotationPeriodDays: 360 / (data.primeMeridianDeg[1] ?? NaN),
    poleRaDeg: data.poleRaDeg,
    poleDecDeg: data.poleDecDeg,
    primeMeridianDeg: data.primeMeridianDeg,
    nutation: data.nutation,
  };
}

export type BodyRecord<T> = Readonly<Record<BodyId, T>>;

export function mapBodies<T>(create: (id: BodyId) => T): Record<BodyId, T> {
  return Object.fromEntries(BODY_IDS.map((id) => [id, create(id)])) as Record<BodyId, T>;
}

/** Radii, poles, rotation and GM come from NAIF kernels; see docs/DATA_SOURCES.md. */
export const BODIES: BodyRecord<Body> = mapBodies(createBody);

export const isBodyId = (value: unknown): value is BodyId =>
  BODY_IDS.includes(value as BodyId);
