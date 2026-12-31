import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide, Group,
  InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, PointsMaterial, Quaternion, SphereGeometry, Sprite, SpriteMaterial,
  TorusGeometry, Vector3, type PerspectiveCamera, type WebGLRenderer,
} from 'three';
import { seededRandom } from '../../utilities/seededRandom';
import { BODIES } from '../astronomy/bodies';
import { toRenderSpace } from '../coordinates/renderFrame';
import { add, cross, dot, length, normalize, subtract, ZERO, type Vec3 } from '../coordinates/vec3';
import { inShadow, rotate } from '../flight/flight';
import type { Pilot } from '../flight/pilot';
import { sampleAt, secondsOf } from '../flight/recording';
import { PAINTS, type PaintId } from '../flight/upgrades';
import { createEnvironment, type Environment } from './environment';
import { createShip } from './ship';

const MAX_GATES = 12;
const STREAKS = 260;
/** Half the edge of the cube of streaks around the camera, km. */
const STREAK_BOX = 0.22;
const SPARKS = 220;
const NEXT = new Color(1.9, 0.78, 0.1);
const LATER = new Color(0.12, 0.5, 0.62);
/** Radians that the camera looks down, so the ground stays in view. */
const TILT = 0.17;
/** Ships are far too small to see over the distances between them, so the ghost never looks smaller than this, in radians. */
const GHOST_SIZE = 0.14;
const SHIP_KM = 0.026;
/** Closer than this, km, the ghost fades out so that it does not cover the player's ship. */
const GHOST_NEAR_KM = 2;
const GHOST = new Color(0.1, 0.5, 0.9);
const DOWN = new Vector3(0, -1, 0);

const x = new Vector3();
const y = new Vector3();
const z = new Vector3();
const basis = new Matrix4();
const MAX_ROCKS = 128;
const ROCK = new Color('#8d6f5c');

/** A soft round spot of light with ragged edges. */
function createGlow(): CanvasTexture {
  const edge = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = edge;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D canvas');
  const random = seededRandom(5);
  context.globalCompositeOperation = 'lighter';
  const spot = (px: number, py: number, radius: number, strength: number) => {
    const gradient = context.createRadialGradient(px, py, 0, px, py, radius);
    gradient.addColorStop(0, `rgb(255 255 255 / ${strength})`);
    gradient.addColorStop(1, 'rgb(255 255 255 / 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, edge, edge);
  };
  spot(edge / 2, edge / 2, edge * 0.42, 0.7);
  for (let i = 0; i < 26; i++) {
    const angle = random() * Math.PI * 2;
    const away = edge * 0.27 * Math.sqrt(random());
    spot(edge / 2 + Math.cos(angle) * away, edge / 2 + Math.sin(angle) * away, edge * (0.07 + 0.14 * random()), 0.22);
  }
  return new CanvasTexture(canvas);
}

/** A lumpy boulder with a mean radius of about 1. */
function createRock(): BufferGeometry {
  const geometry = new SphereGeometry(1, 56, 40);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    const { x: a, y: b, z: c } = point;
    let height = 1 + 0.16 * Math.sin(2.3 * a + 1.7 * b) + 0.12 * Math.sin(3.1 * c - 2.2 * a + 1);
    for (let f = 5, size = 0.055; f < 40; f *= 2.1, size *= 0.5) {
      height += size * Math.sin(f * a + 1.3 * f * c) * Math.cos(f * b - 0.7 * f * a);
    }
    // A few bowl-shaped craters.
    for (const [cx, cy, cz, width] of [[0.6, 0.7, 0.38, 0.5], [-0.8, 0.1, 0.59, 0.4], [0.1, -0.9, -0.42, 0.55], [0.3, 0.2, -0.93, 0.35]] as const) {
      const away = Math.hypot(a - cx, b - cy, c - cz) / width;
      if (away < 1) height -= 0.14 * (1 - away * away);
    }
    point.multiplyScalar(height);
    positions.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const point = new Vector3();
const size = new Vector3();
const turn = new Quaternion();
/** Shares its direction with the render axes. */
const direction = (v: Vec3): Vec3 => toRenderSpace(v, ZERO);

/** Ship, rings of light, speed lines and explosion. Everything here is invented and only for play. */
export class FlightView {
  readonly group = new Group();
  private readonly ship = createShip();
  private readonly ghost = this.ship.group.clone();
  private readonly ghostMaterial = new MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  private readonly rings: { group: Group; ring: MeshBasicMaterial; veil: Mesh }[] = [];
  private readonly ringGeometry = new TorusGeometry(1, 0.035, 10, 96);
  private readonly veilGeometry = new CircleGeometry(1, 64);
  private readonly veilMaterial = new MeshBasicMaterial({
    color: '#f2b65a', transparent: true, opacity: 0.018, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
  });
  private readonly streaks: LineSegments<BufferGeometry, LineBasicMaterial>;
  private readonly rocks = new InstancedMesh(createRock(), new MeshStandardMaterial({ roughness: 1 }), MAX_ROCKS);
  private readonly dust = new Float32Array(STREAKS * 3);
  private readonly sparks: Points<BufferGeometry, PointsMaterial>;
  private readonly sparkSpeeds = new Float32Array(SPARKS * 3);
  private readonly glow = createGlow();
  private readonly puffs: { sprite: Sprite; offset: Vector3; delay: number }[] = [];
  private environment: { body: string; value: Environment } | undefined;
  private painted: PaintId | undefined;
  private thrust = 0;
  private light = 1;
  private seconds = 0;

  constructor() {
    this.ghost.traverse((part) => {
      if (part instanceof Mesh) part.material = this.ghostMaterial;
    });
    this.group.add(this.ship.group, this.ghost);
    for (let i = 0; i < MAX_GATES; i++) {
      const group = new Group();
      const ring = new MeshBasicMaterial();
      const veil = new Mesh(this.veilGeometry, this.veilMaterial);
      group.add(new Mesh(this.ringGeometry, ring), veil);
      this.rings.push({ group, ring, veil });
      this.group.add(group);
    }
    const random = seededRandom(11);
    for (let i = 0; i < this.dust.length; i++) this.dust[i] = (random() * 2 - 1) * STREAK_BOX;
    const lines = new BufferGeometry();
    lines.setAttribute('position', new BufferAttribute(new Float32Array(STREAKS * 6), 3));
    this.streaks = new LineSegments(lines, new LineBasicMaterial({
      color: '#9fc4d8', transparent: true, depthWrite: false, blending: AdditiveBlending,
    }));
    this.streaks.frustumCulled = false;
    for (let i = 0; i < SPARKS; i++) {
      const height = random() * 2 - 1;
      const angle = random() * Math.PI * 2;
      const speed = 0.006 + 0.05 * random() ** 2;
      const flat = Math.sqrt(1 - height * height);
      this.sparkSpeeds.set([Math.cos(angle) * flat * speed, height * speed, Math.sin(angle) * flat * speed], i * 3);
    }
    const cloud = new BufferGeometry();
    cloud.setAttribute('position', new BufferAttribute(new Float32Array(SPARKS * 3), 3));
    this.sparks = new Points(cloud, new PointsMaterial({
      size: 0.0011, map: this.glow, transparent: true, depthWrite: false, blending: AdditiveBlending,
    }));
    this.sparks.frustumCulled = false;
    this.rocks.frustumCulled = false;
    this.group.add(this.rocks, this.streaks, this.sparks);
    for (let i = 0; i < 14; i++) {
      const sprite = new Sprite(new SpriteMaterial({
        map: this.glow, transparent: true, depthWrite: false, blending: AdditiveBlending, rotation: random() * 6,
      }));
      const offset = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.022);
      this.puffs.push({ sprite, offset, delay: i === 0 ? 0 : random() * 0.35 });
      this.group.add(sprite);
    }
    this.group.visible = false;
  }

  /** `sunlight` is the level that other surfaces get here. */
  update(
    pilot: Pilot | undefined, center: Vec3, sun: Vec3, cameraPosition: Vec3, sunlight: number,
    renderer: WebGLRenderer, delta: number, calm: boolean, paintId: PaintId,
  ): void {
    this.group.visible = pilot !== undefined;
    if (!pilot) return;
    const { flight } = pilot;
    const { body } = flight.spec;
    if (this.environment?.body !== body) {
      this.environment?.value.dispose();
      this.environment = { body, value: createEnvironment(renderer, BODIES[body].color, 0.3) };
      for (const surface of this.ship.surfaces) {
        surface.envMap = this.environment.value.texture;
        surface.needsUpdate = true;
      }
    }
    if (this.painted !== paintId) {
      const paint = PAINTS.find(({ id }) => id === paintId);
      if (paint) this.ship.paint(paint);
      this.painted = paintId;
    }
    this.seconds += delta;
    const place = (local: Vec3) => toRenderSpace(add(center, local), cameraPosition);
    const at = place(flight.position);
    const { group } = this.ship;
    const lost = flight.phase === 'lost';

    const up = rotate(flight.up, flight.forward, pilot.bank);
    y.set(...direction(up));
    z.set(...direction(flight.forward)).negate();
    x.crossVectors(y, z);
    group.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
    group.position.set(...at);
    group.visible = !lost;
    const lit = inShadow(body, flight.position, pilot.states) ? 0 : 1;
    this.light += (lit - this.light) * (1 - Math.exp(-3 * delta));
    const outwards = normalize(flight.position);
    // The day side below lights the ship too.
    const day = Math.max(0, dot(outwards, normalize(subtract(sun, center))) + 0.1);
    const near = (BODIES[body].radiusKm / length(flight.position)) ** 2;
    const goal = flight.phase !== 'flying' ? 0.3 : flight.boosting ? 1 : pilot.controls.brake ? 0.1 : 0.45;
    this.thrust += (goal - this.thrust) * (1 - Math.exp(-9 * delta));
    // The ship's own lamps keep it visible in a shadow.
    this.ship.light(Math.min(sunlight, 1.5) * Math.max(this.light, 0.14), 0.35 + 0.9 * day * near, this.thrust, calm ? 0 : this.seconds);
    // Reflections have the planet below, wherever that is now.
    point.set(...direction(outwards)).negate();
    turn.setFromUnitVectors(DOWN, point);
    for (const surface of this.ship.surfaces) surface.envMapRotation.setFromQuaternion(turn);

    this.updateGhost(pilot, place);

    const pulse = calm ? 1 : 1 + 0.18 * Math.sin(this.seconds * 6);
    this.rings.forEach(({ group: ring, ring: material, veil }, i) => {
      const gate = flight.gates[i];
      ring.visible = gate !== undefined && i >= flight.nextGate && !pilot.showcase;
      if (!gate || !ring.visible) return;
      ring.position.set(...place(gate.position));
      ring.scale.setScalar(gate.radiusKm);
      ring.lookAt(point.set(...direction(gate.normal)).add(ring.position));
      const next = i === flight.nextGate;
      veil.visible = next;
      material.color.copy(next ? NEXT : LATER).multiplyScalar(next ? pulse : 1);
    });

    this.rocks.count = Math.min(flight.rocks.length, MAX_ROCKS);
    this.rocks.visible = this.rocks.count > 0;
    this.rocks.material.color.copy(ROCK).multiplyScalar(Math.min(sunlight, 2.2));
    for (let i = 0; i < this.rocks.count; i++) {
      const rock = flight.rocks[i];
      if (!rock) break;
      turn.setFromAxisAngle(point.set(Math.sin(i * 3), Math.cos(i * 5), Math.sin(i * 7 + 1)).normalize(), i + (calm ? 0 : this.seconds * 0.35));
      this.rocks.setMatrixAt(i, basis.compose(point.set(...place(rock.position)), turn, size.setScalar(rock.radiusKm)));
    }
    this.rocks.instanceMatrix.needsUpdate = true;

    this.updateStreaks(flight.velocity, flight.phase === 'flying' ? length(flight.velocity) / flight.spec.boost : 0, delta, calm);
    this.updateExplosion(lost ? pilot.ended : undefined, at);
  }

  /** The earlier flight at the same moment. Its direction is true, its size is not. */
  private updateGhost({ flight, ghost }: Pilot, place: (local: Vec3) => readonly [number, number, number]): void {
    const state =
      ghost && flight.phase === 'flying' && flight.elapsed < secondsOf(ghost)
        ? sampleAt(ghost, flight.elapsed, flight.spec.timeScale)
        : undefined;
    this.ghost.visible = state !== undefined;
    if (!state) return;
    this.ghost.position.set(...place(state.position));
    const away = this.ghost.position.length();
    this.ghost.scale.setScalar(Math.max(1, (away * GHOST_SIZE) / SHIP_KM) * 0.001);
    this.ghostMaterial.color.copy(GHOST).multiplyScalar(0.55 * Math.min(1, Math.max(0, length(subtract(state.position, flight.position)) / GHOST_NEAR_KM - 0.1)));
    y.set(...direction(state.up));
    z.set(...direction(state.forward)).negate();
    x.crossVectors(y, z);
    this.ghost.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
  }

  private updateStreaks(velocity: Vec3, speed: number, delta: number, calm: boolean): void {
    const { geometry, material } = this.streaks;
    this.streaks.visible = speed > 0 && !calm;
    if (!this.streaks.visible) return;
    const flow = direction(normalize(velocity));
    const travel = speed * 1.1 * delta;
    const tail = 0.004 + 0.045 * speed * speed;
    material.opacity = Math.min(0.55, 0.12 + 0.4 * speed * speed);
    const lines = geometry.getAttribute('position').array;
    for (let i = 0; i < STREAKS * 3; i++) {
      const along = flow[i % 3] ?? 0;
      let value = (this.dust[i] ?? 0) - along * travel;
      if (value > STREAK_BOX) value -= 2 * STREAK_BOX;
      if (value < -STREAK_BOX) value += 2 * STREAK_BOX;
      this.dust[i] = value;
      const vertex = Math.floor(i / 3) * 6 + (i % 3);
      lines[vertex] = value;
      lines[vertex + 3] = value + along * tail;
    }
    geometry.getAttribute('position').needsUpdate = true;
  }

  private updateExplosion(seconds: number | undefined, at: Vec3): void {
    const burning = seconds !== undefined && seconds < 4;
    this.sparks.visible = burning;
    for (const { sprite } of this.puffs) sprite.visible = burning;
    if (!burning) return;
    this.sparks.position.set(...at);
    const positions = this.sparks.geometry.getAttribute('position');
    const reach = 1 - Math.exp(-1.4 * seconds);
    for (let i = 0; i < SPARKS * 3; i++) positions.array[i] = (this.sparkSpeeds[i] ?? 0) * reach * 1.6;
    positions.needsUpdate = true;
    this.sparks.material.color.setRGB(6, 2.4, 0.6).multiplyScalar(Math.exp(-1.1 * seconds));
    for (const { sprite, offset, delay } of this.puffs) {
      const age = Math.max(seconds - delay, 0);
      sprite.position.set(...at).addScaledVector(offset, 0.6 + reach);
      sprite.scale.setScalar(0.012 + 0.034 * (1 - Math.exp(-3.5 * age)));
      // White-hot, then orange, then a dull red.
      const heat = age === 0 ? 0 : Math.exp(-2.6 * age);
      sprite.material.color.setRGB(3.2 * heat, 1.7 * heat ** 1.5, 0.7 * heat ** 2.4);
    }
  }

  /** Writes where the next gate is on the screen, for the pointer. Call after the camera has moved. */
  mark(pilot: Pilot, center: Vec3, cameraPosition: Vec3, camera: PerspectiveCamera): void {
    const gate = pilot.flight.gates[pilot.flight.nextGate];
    if (!gate) return;
    point.set(...toRenderSpace(add(center, gate.position), cameraPosition));
    const ahead = point.dot(x.set(...direction(pilot.viewForward))) > 0;
    point.project(camera);
    pilot.marker = {
      x: ahead ? point.x : -point.x,
      y: ahead ? point.y : -point.y,
      ahead,
      distanceKm: length(subtract(gate.position, pilot.flight.position)),
    };
  }

  dispose(): void {
    this.environment?.value.dispose();
    this.ship.dispose();
    this.ghostMaterial.dispose();
    for (const { ring } of this.rings) ring.dispose();
    this.rocks.dispose();
    for (const object of [this.rocks, this.streaks, this.sparks]) {
      object.geometry.dispose();
      object.material.dispose();
    }
    for (const { sprite } of this.puffs) sprite.material.dispose();
    for (const resource of [this.glow, this.ringGeometry, this.veilGeometry, this.veilMaterial]) resource.dispose();
  }
}

/** Points a camera at the origin along the pilot's view. */
export function aimCamera(camera: PerspectiveCamera, { viewForward, viewUp }: Pilot, shake: number): void {
  const forward = direction(rotate(viewForward, normalize(cross(viewForward, viewUp)), -TILT));
  const side = direction(cross(viewForward, viewUp));
  z.set(...forward).negate();
  x.set(...side);
  y.crossVectors(z, x);
  z.addScaledVector(x, (Math.random() - 0.5) * shake).addScaledVector(y, (Math.random() - 0.5) * shake).normalize();
  x.crossVectors(y, z).normalize();
  y.crossVectors(z, x);
  camera.position.set(0, 0, 0);
  camera.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
  camera.updateMatrixWorld();
}
