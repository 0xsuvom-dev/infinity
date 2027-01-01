import { Group, Matrix4, Quaternion, Vector3, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { BODIES } from '../astronomy/bodies';
import { toRenderSpace } from '../coordinates/renderFrame';
import { add, length, ZERO, type Vec3 } from '../coordinates/vec3';
import { advice, forecast, moonDistance, MOON_REALM_KM, shipAxes, type MoonTrip } from '../flight/moonTrip';
import type { Path } from '../flight/transfer';
import { PAINTS, type PaintId } from '../flight/upgrades';
import type { TripMarks } from '../universe/simulation';
import { createEnvironment, type Environment } from './environment';
import { createShip, type Ship } from './ship';

const GOOD = '#7fd6ee';
const BAD = '#f2b65a';
/** The ship never looks smaller than this, in radians. Its true size would be invisible. */
const SHIP_SIZE = 0.09;
const SHIP_KM = 0.026;
/** How much of the path to draw after passing the Moon. */
const AFTER_SECONDS = 86_400;
const MOON_ARC_POINTS = 48;

const point = new Vector3();
const x = new Vector3();
const y = new Vector3();
const z = new Vector3();
const basis = new Matrix4();
const turn = new Quaternion();
const DOWN = new Vector3(0, -1, 0);

class PathLine {
  readonly line: Line2;
  private readonly material: LineMaterial;

  constructor(color: string, opacity: number, width: number) {
    this.material = new LineMaterial({ color, opacity, linewidth: width, transparent: true, depthWrite: false, toneMapped: false });
    this.line = new Line2(new LineGeometry(), this.material);
    this.line.frustumCulled = false;
    this.line.visible = false;
  }

  write(points: readonly Vec3[]): void {
    this.line.geometry.dispose();
    this.line.geometry = new LineGeometry();
    this.line.visible = points.length > 1;
    if (this.line.visible) this.line.geometry.setPositions(points.flatMap((p) => toRenderSpace(p, ZERO)));
  }

  color(color: string): void {
    this.material.color.set(color);
  }

  dispose(): void {
    this.line.geometry.dispose();
    this.material.dispose();
  }
}

/** The path, the Moon's way and the ship of a trip to the Moon. */
export class TripView {
  readonly group = new Group();
  private readonly path = new PathLine(GOOD, 0.95, 2.5);
  private readonly moonArc = new PathLine('#9aa3a8', 0.35, 1.5);
  /** Made when first needed, because its textures take time. */
  private ship: { model: Ship; environment: Environment } | undefined;
  private drawn: { path: Path; nearMoon: boolean } | undefined;
  private painted: PaintId | undefined;
  private thrust = 0;
  private seconds = 0;

  constructor() {
    this.group.add(this.path.line, this.moonArc.line);
    this.group.visible = false;
  }

  /** `earth` is Earth's position in the same axes as `cameraPosition`. */
  update(
    trip: MoonTrip | undefined, earth: Vec3, cameraPosition: Vec3, sunlight: number,
    renderer: WebGLRenderer, delta: number, calm: boolean, paintId: PaintId,
  ): void {
    this.group.visible = trip !== undefined;
    if (!trip) return;
    this.seconds += delta;
    const { path, skyAt, motion, phase } = trip;
    const nearMoon = trip.arrived;
    const moon = add(earth, skyAt(motion.seconds).moon);
    if (this.drawn?.path !== path || this.drawn.nearMoon !== nearMoon) {
      this.drawn = { path, nearMoon };
      if (nearMoon) {
        // Seen from the Moon, the path is the bend or the orbit around it.
        this.path.write(path.points.filter((p) => length(p.fromMoon) < MOON_REALM_KM).map((p) => p.fromMoon));
        this.moonArc.write([]);
      } else {
        const last = path.closest.seconds + AFTER_SECONDS;
        this.path.write(path.points.filter((p) => p.seconds <= last).map((p) => p.position));
        this.moonArc.write(Array.from({ length: MOON_ARC_POINTS }, (_, i) => skyAt((path.closest.seconds * i) / (MOON_ARC_POINTS - 1)).moon));
      }
    }
    const now = nearMoon ? advice(trip) : undefined;
    const good = phase === 'won' || (nearMoon ? now !== 'hit' && now !== 'late' : forecast(trip).kind === 'pass');
    this.path.color(good ? GOOD : BAD);
    this.path.line.position.set(...toRenderSpace(nearMoon ? moon : earth, cameraPosition));
    this.moonArc.line.position.set(...toRenderSpace(earth, cameraPosition));

    const shown = phase === 'flying' || phase === 'won';
    if (this.ship) this.ship.model.group.visible = shown;
    if (!shown) return;
    if (!this.ship) {
      const environment = createEnvironment(renderer, BODIES.moon.color, 0.3);
      const model = createShip();
      for (const surface of model.surfaces) surface.envMap = environment.texture;
      this.ship = { model, environment };
      this.group.add(model.group);
    }
    const { model } = this.ship;
    if (this.painted !== paintId) {
      const paint = PAINTS.find(({ id }) => id === paintId);
      if (paint) model.paint(paint);
      this.painted = paintId;
    }
    model.group.position.set(...toRenderSpace(add(earth, motion.position), cameraPosition));
    model.group.scale.setScalar(Math.max(1, (model.group.position.length() * SHIP_SIZE) / SHIP_KM) * 0.001);
    const { forward, up } = shipAxes(trip);
    y.set(...toRenderSpace(up, ZERO));
    z.set(...toRenderSpace(forward, ZERO)).negate();
    x.crossVectors(y, z);
    model.group.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
    turn.setFromUnitVectors(DOWN, point.copy(y).negate());
    for (const surface of model.surfaces) surface.envMapRotation.setFromQuaternion(turn);
    const goal = trip.braking || (phase === 'flying' && trip.played < 1.2) ? 1 : 0;
    this.thrust += (goal - this.thrust) * (1 - Math.exp(-9 * delta));
    model.light(Math.min(sunlight, 1.5), 0.6, this.thrust, calm ? 0 : this.seconds);
  }

  /** Writes where things are on the screen, for their names. Call after the camera has moved. */
  mark(trip: MoonTrip, earth: Vec3, cameraPosition: Vec3, camera: PerspectiveCamera, marks: TripMarks): void {
    const { skyAt, motion, path, phase } = trip;
    const place = (name: keyof TripMarks, local: Vec3, shown: boolean) => {
      point.set(...toRenderSpace(add(earth, local), cameraPosition));
      point.project(camera);
      const inside = Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && point.z < 1;
      Object.assign(marks[name], { x: point.x, y: point.y, shown: shown && inside });
    };
    const far = !trip.arrived;
    place('earth', ZERO, far);
    place('moon', skyAt(motion.seconds).moon, far && (phase === 'plan' || moonDistance(trip) > MOON_REALM_KM));
    place('meeting', skyAt(path.closest.seconds).moon, far);
  }

  dispose(): void {
    this.path.dispose();
    this.moonArc.dispose();
    this.ship?.model.dispose();
    this.ship?.environment.dispose();
  }
}
