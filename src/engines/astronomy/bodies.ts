export type BodyId = 'sun' | 'earth' | 'moon';

export interface Body {
  readonly id: BodyId;
  readonly name: string;
  readonly classification: string;
  /** Mean radius, km. */
  readonly radiusKm: number;
  /** Gravitational parameter GM, km^3/s^2. */
  readonly gmKm3S2: number;
  /** Flat placeholder colour. It is not a measured albedo. */
  readonly placeholderColor: string;
}

/** Sources for every value are recorded in docs/DATA_SOURCES.md. */
export const BODIES: Readonly<Record<BodyId, Body>> = {
  sun: {
    id: 'sun',
    name: 'Sun',
    classification: 'Star, G2V',
    radiusKm: 695_700,
    gmKm3S2: 132_712_440_041.27942,
    placeholderColor: '#fff1d6',
  },
  earth: {
    id: 'earth',
    name: 'Earth',
    classification: 'Terrestrial planet',
    radiusKm: 6371.0084,
    gmKm3S2: 398_600.43550702266,
    placeholderColor: '#4f86b8',
  },
  moon: {
    id: 'moon',
    name: 'Moon',
    classification: 'Natural satellite of Earth',
    radiusKm: 1737.4,
    gmKm3S2: 4902.80011845755,
    placeholderColor: '#a7a39c',
  },
};

export const BODY_IDS: readonly BodyId[] = ['sun', 'earth', 'moon'];
