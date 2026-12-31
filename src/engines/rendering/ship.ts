import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry,
  DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, SphereGeometry,
  SRGBColorSpace, TorusGeometry, type Texture,
} from 'three';
import type { Paint } from '../flight/upgrades';
import { seededRandom } from '../../utilities/seededRandom';

/*
 * The player's ship. It is invented: a 26 m spaceplane with two engines. Modelled in metres with
 * the nose towards -z and the roof towards +y.
 */

/** Position along the ship, half width, half height, height of the middle, squareness. */
type Section = readonly [z: number, width: number, height: number, y: number, power: number];

/** Joins cross sections into one smooth skin. */
function loft(sections: readonly Section[], around: number): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  sections.forEach(([z, width, height, y, power], row) => {
    for (let i = 0; i <= around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const bend = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / power);
      positions.push(width * bend(c), y + height * bend(s), z);
      uvs.push((i / around) * 2, z / 13);
      if (row === 0 || i === 0) continue;
      const here = row * (around + 1) + i;
      const before = here - around - 1;
      indices.push(before - 1, here - 1, before, before, here - 1, here);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A thin tapered wing between two chords: [x, y, front z, back z, thickness]. */
type Chord = readonly [x: number, y: number, front: number, back: number, thickness: number];
function wing(chords: readonly Chord[]): BufferGeometry {
  const profile = [[0, 0], [0.06, 0.6], [0.3, 1], [0.7, 0.6], [1, 0.03], [0.7, -0.35], [0.3, -0.55], [0.06, -0.4]] as const;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const n = profile.length;
  chords.forEach(([x, y, front, back, thickness], row) => {
    profile.forEach(([along, high]) => {
      const z = front + (back - front) * along;
      positions.push(x, y + high * thickness, z);
      uvs.push(x / 6, z / 13);
    });
    if (row === 0) return;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      const [a, b, c, d] = [(row - 1) * n + i, (row - 1) * n + next, row * n + i, row * n + next];
      indices.push(a, c, b, b, c, d);
    }
  });
  const tip = (chords.length - 1) * n;
  for (let i = 1; i < n - 1; i++) indices.push(tip, tip + i, tip + i + 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Heat-resistant tiles: `color` for the paint, `relief` for seams and roughness. */
function paintTiles(): { color: Texture; relief: Texture } {
  const size = 1024;
  const layer = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No 2D canvas');
    return { canvas, context };
  };
  const color = layer();
  const relief = layer();
  const random = seededRandom(7);
  color.context.fillStyle = '#c9ccce';
  color.context.fillRect(0, 0, size, size);
  relief.context.fillStyle = '#bbb';
  relief.context.fillRect(0, 0, size, size);
  const split = (x: number, y: number, w: number, h: number, depth: number): void => {
    if (depth > 0 && (depth > 3 || random() < 0.8)) {
      const at = 0.35 + random() * 0.3;
      if (w > h) {
        split(x, y, w * at, h, depth - 1);
        split(x + w * at, y, w * (1 - at), h, depth - 1);
      } else {
        split(x, y, w, h * at, depth - 1);
        split(x, y + h * at, w, h * (1 - at), depth - 1);
      }
      return;
    }
    const shade = 196 + Math.round(random() * 16);
    const dark = random() < 0.025;
    color.context.fillStyle = dark ? '#5b6166' : `rgb(${shade}, ${shade + 2}, ${shade + 4})`;
    color.context.fillRect(x, y, w, h);
    const rough = 130 + Math.round(random() * 80);
    relief.context.fillStyle = `rgb(${rough}, ${rough}, ${rough})`;
    relief.context.fillRect(x, y, w, h);
    for (const { context } of [color, relief]) {
      context.strokeStyle = context === relief.context ? '#222' : 'rgb(70 76 82 / 0.6)';
      context.lineWidth = 1.5;
      context.strokeRect(x, y, w, h);
    }
    // Streaks of wear along the flow.
    for (let i = 0; i < 3; i++) {
      color.context.fillStyle = `rgb(60 52 44 / ${0.03 + random() * 0.07})`;
      color.context.fillRect(x + random() * w, y, 1 + random() * 5, h);
    }
  };
  split(0, 0, size, size, 8);
  const texture = (canvas: HTMLCanvasElement) => {
    const result = new CanvasTexture(canvas);
    result.wrapS = result.wrapT = RepeatWrapping;
    result.anisotropy = 8;
    return result;
  };
  const colorMap = texture(color.canvas);
  colorMap.colorSpace = SRGBColorSpace;
  return { color: colorMap, relief: texture(relief.canvas) };
}

export interface Ship {
  readonly group: Group;
  /** `sunlight` as on other surfaces, `glow` is light from the planet, `thrust` is 0 to 1. */
  readonly light: (sunlight: number, glow: number, thrust: number, seconds: number) => void;
  readonly paint: (paint: Paint) => void;
  readonly surfaces: readonly MeshStandardMaterial[];
  readonly dispose: () => void;
}

export function createShip(): Ship {
  const group = new Group();
  const { color, relief } = paintTiles();
  const standard = (options: ConstructorParameters<typeof MeshStandardMaterial>[0]) =>
    new MeshStandardMaterial(options);
  const hull = standard({
    map: color, bumpMap: relief, bumpScale: 1.2, roughnessMap: relief, roughness: 0.75, metalness: 0.35, side: DoubleSide,
  });
  const belly = standard({ color: '#1c1f22', bumpMap: relief, bumpScale: 1.5, roughnessMap: relief, roughness: 0.8, metalness: 0.2 });
  const glass = standard({ color: '#0a0d10', roughness: 0.06, metalness: 0.9 });
  const metal = standard({ color: '#8d8a86', roughness: 0.32, metalness: 1, side: DoubleSide });
  const accent = standard({ color: '#d9641e', roughness: 0.45, metalness: 0.15 });
  const surfaces = [hull, belly, glass, metal, accent];
  const base = surfaces.map((m) => m.color.clone());
  const flame = new MeshBasicMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  });
  const core = new MeshBasicMaterial();
  const lamp = new MeshBasicMaterial();
  const geometries: BufferGeometry[] = [];
  const add = (geometry: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, x = 0, y = 0, z = 0): Mesh => {
    geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  add(loft([
    [-14, 0.05, 0.04, -0.25, 2], [-13.4, 0.42, 0.26, -0.22, 2.1], [-12, 0.95, 0.6, -0.14, 2.3],
    [-10, 1.45, 1, 0, 2.5], [-7, 1.85, 1.38, 0.16, 2.8], [-3, 2.1, 1.5, 0.2, 3], [2, 2.25, 1.45, 0.16, 3.2],
    [7, 2.2, 1.3, 0.12, 3.2], [10, 1.95, 1.1, 0.1, 3], [11, 1.5, 0.8, 0.1, 3], [11.05, 0.02, 0.02, 0.1, 2],
  ], 48), hull);
  add(loft([
    [-13.2, 0.3, 0.1, -0.42, 2], [-11, 1.15, 0.35, -0.62, 2.4], [-6, 1.8, 0.45, -0.98, 3],
    [4, 2.2, 0.45, -1.05, 3.4], [10, 1.9, 0.3, -0.85, 3], [10.8, 0.3, 0.05, -0.7, 2],
  ], 36), belly);
  // Cockpit window, set into the roof.
  add(loft([
    [-10.6, 0.1, 0.05, 0.86, 2], [-9.8, 0.75, 0.42, 0.82, 2.2], [-8.4, 1.05, 0.72, 0.95, 2.4],
    [-6.6, 1.0, 0.72, 1.12, 2.4], [-4.6, 0.55, 0.4, 1.4, 2.2], [-3.6, 0.05, 0.05, 1.66, 2],
  ], 32), glass);
  // Spine behind the cockpit.
  add(loft([
    [-5.2, 0.35, 0.2, 1.45, 2.4], [-3, 0.75, 0.5, 1.5, 2.8], [4, 0.8, 0.5, 1.42, 3], [9.8, 0.4, 0.25, 1.2, 2.6],
    [10.2, 0.02, 0.02, 1.15, 2],
  ], 24), hull);
  for (const side of [-1, 1]) {
    add(wing([
      [side * 1.5, -0.35, -7.5, 9.6, 0.42], [side * 2.7, -0.4, -3.8, 9.8, 0.36], [side * 5.4, -0.42, 2.6, 10, 0.24],
      [side * 8.4, -0.3, 6.4, 10.4, 0.13],
    ]), hull);
    // Coloured edge at the wing tip, then a small upturned fin.
    add(wing([[side * 8.4, -0.3, 6.35, 10.45, 0.14], [side * 8.75, 0.05, 6.9, 10.6, 0.12], [side * 9.3, 1.9, 9.1, 11.1, 0.06]]), accent);
    add(wing([[side * 1.5, 1, 4.6, 10.6, 0.16], [side * 2.4, 2.4, 6.9, 11, 0.12], [side * 3.1, 3.7, 8.9, 11.5, 0.06]]), hull);
    // Engine housings with nozzles.
    add(loft([
      [-1.5, 0.5, 0.35, -0.1, 3], [-1.2, 0.95, 0.8, -0.1, 3], [4, 1.1, 0.95, -0.08, 2.6], [9, 1.05, 0.98, 0, 2.2],
      [11.2, 0.86, 0.86, 0, 2], [11.3, 0.7, 0.7, 0, 2],
    ], 32), hull, side * 2.75);
    add(new CylinderGeometry(0.72, 0.5, 0.1, 24), glass, side * 2.75, -0.1, -1.4).rotation.x = Math.PI / 2;
    add(new CylinderGeometry(0.92, 0.66, 1.7, 36, 1, true), metal, side * 2.75, 0, 12).rotation.x = Math.PI / 2;
    add(new TorusGeometry(0.92, 0.05, 8, 36), metal, side * 2.75, 0, 12.85);
    add(new SphereGeometry(0.62, 20, 12), core, side * 2.75, 0, 11.6);
    add(new SphereGeometry(0.09, 8, 6), lamp, side * 9.3, 1.95, 10.6);
  }
  const flames = [-1, 1].flatMap((side) => [[0.8, 1], [0.42, 0.72]].map(([radius = 1, reach = 1]) => {
    // The cone's base sits in the nozzle, so it grows backwards.
    const cone = new ConeGeometry(radius, 1, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    const mesh = add(cone, flame, side * 2.75, 0, 12.3);
    return { mesh, reach };
  }));

  const hot = new Color(0.55, 0.8, 1);
  group.scale.setScalar(0.001);
  return {
    group,
    surfaces,
    paint: (paint) => {
      base[surfaces.indexOf(hull)]?.set(paint.hull);
      base[surfaces.indexOf(accent)]?.set(paint.accent);
      hull.metalness = paint.metalness;
      hot.set(paint.flame);
    },
    light: (sunlight, glow, thrust, seconds) => {
      surfaces.forEach((m, i) => {
        m.color.copy(base[i] ?? m.color).multiplyScalar(sunlight);
        m.envMapIntensity = glow;
      });
      const flicker = 1 + 0.07 * Math.sin(seconds * 47) + 0.05 * Math.sin(seconds * 83);
      core.color.copy(hot).multiplyScalar(1.2 + 5 * thrust);
      flame.color.copy(hot).multiplyScalar((0.25 + 0.9 * thrust) * flicker);
      lamp.color.setRGB(3, 0.6, 0.3).multiplyScalar(Math.sin(seconds * 5) > 0.6 ? 1 : 0.1);
      for (const { mesh, reach } of flames) mesh.scale.set(1, 1, (1.5 + 13 * thrust) * reach * flicker);
    },
    dispose: () => {
      for (const resource of [...geometries, ...surfaces, flame, core, lamp, color, relief]) resource.dispose();
    },
  };
}
