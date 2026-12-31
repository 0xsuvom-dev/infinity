import type { BodyId } from '../astronomy/bodies';
import type { Ephemeris, State } from '../astronomy/ephemeris';
import { add, type Vec3 } from '../coordinates/vec3';
import type { CraftId } from './craft';
import trajectoriesJson from './data/trajectories.json';

const SECONDS_PER_DAY = 86_400;
const COLUMNS = 7;

export interface Segment {
  /** The body that positions are relative to. */
  readonly center: BodyId;
  readonly firstRow: number;
  readonly rows: number;
}

export interface TrajectoryManifest {
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly startJd: number;
  readonly endJd: number;
  readonly source: string;
  readonly segments: readonly Segment[];
}

export const trajectoryManifests = trajectoriesJson as Readonly<
  Record<CraftId, TrajectoryManifest>
>;

export interface RelativeState extends State {
  readonly center: BodyId;
}

/** Spacecraft positions fitted to JPL Horizons (tools/missions). Time is JD TDB. */
export class Trajectory {
  constructor(
    private readonly values: Float64Array,
    readonly manifest: TrajectoryManifest,
  ) {
    if (values.byteLength !== manifest.bytes) {
      throw new Error(`Trajectory is ${values.byteLength} bytes; expected ${manifest.bytes}`);
    }
  }

  private at(row: number, column: number): number {
    return this.values[row * COLUMNS + column] ?? 0;
  }

  /** First and last time of a segment. */
  span({ firstRow, rows }: Segment): { start: number; end: number } {
    return { start: this.at(firstRow, 0), end: this.at(firstRow + rows - 1, 0) };
  }

  /** The segment for a time. Where two overlap, the later one is used. */
  segmentAt(jdTdb: number): Segment | undefined {
    const { segments } = this.manifest;
    const segment = segments.findLast((s) => this.at(s.firstRow, 0) <= jdTdb);
    return segment && jdTdb <= this.span(segment).end ? segment : undefined;
  }

  /** Position and velocity relative to a segment's centre, by cubic Hermite interpolation. */
  relative(segment: Segment, jdTdb: number): RelativeState {
    let low = segment.firstRow;
    let high = segment.firstRow + segment.rows - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (this.at(middle, 0) <= jdTdb) low = middle;
      else high = middle;
    }
    const days = this.at(high, 0) - this.at(low, 0);
    const h = days * SECONDS_PER_DAY;
    const s = (jdTdb - this.at(low, 0)) / days;
    const position: [number, number, number] = [0, 0, 0];
    const velocity: [number, number, number] = [0, 0, 0];
    for (let axis = 0; axis < 3; axis++) {
      const p0 = this.at(low, 1 + axis);
      const p1 = this.at(high, 1 + axis);
      const v0 = this.at(low, 4 + axis);
      const v1 = this.at(high, 4 + axis);
      position[axis] =
        (1 + 2 * s) * (1 - s) ** 2 * p0 +
        s * (1 - s) ** 2 * h * v0 +
        s * s * (3 - 2 * s) * p1 +
        s * s * (s - 1) * h * v1;
      velocity[axis] =
        (6 * s * (s - 1) * (p0 - p1)) / h +
        (1 - s) * (1 - 3 * s) * v0 +
        s * (3 * s - 2) * v1;
    }
    return { center: segment.center, position, velocity };
  }

  /** Heliocentric state, or undefined outside the mission. `centerState` gives a body's state. */
  state(jdTdb: number, centerState: (id: BodyId) => State): State | undefined {
    const segment = this.segmentAt(jdTdb);
    if (!segment) return undefined;
    const { position, velocity } = this.relative(segment, jdTdb);
    const center = centerState(segment.center);
    return {
      position: add(center.position, position),
      velocity: add(center.velocity, velocity),
    };
  }

  /** Times that draw the path smoothly: more of them where it bends. */
  pathTimes(): number[] {
    const times: number[] = [];
    for (const segment of this.manifest.segments) {
      const { start, end } = this.span(segment);
      const step = segment.center === 'sun' ? 10 : 1;
      for (let t = start; t < end; t += t - this.manifest.startJd > 5000 ? 60 : step) times.push(t);
    }
    times.push(this.manifest.endJd);
    return times;
  }

  /** Path around one planet, relative to it, with extra points between the stored rows. */
  encounterPath(segment: Segment, pointsPerRow: number): { jdTdb: number; position: Vec3 }[] {
    const path: { jdTdb: number; position: Vec3 }[] = [];
    for (let row = segment.firstRow; row < segment.firstRow + segment.rows - 1; row++) {
      const from = this.at(row, 0);
      const step = (this.at(row + 1, 0) - from) / pointsPerRow;
      for (let i = 0; i < pointsPerRow; i++) {
        const jdTdb = from + i * step;
        path.push({ jdTdb, position: this.relative(segment, jdTdb).position });
      }
    }
    return path;
  }

  heliocentric(jdTdb: number, ephemeris: Ephemeris): Vec3 | undefined {
    return this.state(jdTdb, (id) => ephemeris.state(id, jdTdb))?.position;
  }
}

export async function loadTrajectory(id: CraftId, baseUrl: string): Promise<Trajectory> {
  const manifest = trajectoryManifests[id];
  const response = await fetch(`${baseUrl}${manifest.file}`);
  if (!response.ok) throw new Error(`Trajectory download failed (${response.status})`);
  const data = await response.arrayBuffer();
  if (globalThis.crypto?.subtle) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
    const hex = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
    if (hex !== manifest.sha256) throw new Error('Trajectory checksum does not match');
  }
  return new Trajectory(new Float64Array(data), manifest);
}
