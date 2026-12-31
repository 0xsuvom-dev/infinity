import {
  BoxGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh,
  MeshStandardMaterial, SphereGeometry, Vector2, Vector3,
  type BufferGeometry,
} from 'three';
import type { Vec3 } from '../coordinates/vec3';

/*
 * Voyager 2 from its published dimensions (NSSDCA 1977-076A): a ten-sided bus 1.78 m across and
 * 0.47 m high, a 3.66 m antenna, a 13 m magnetometer boom, a 2.5 m science boom opposite it, a
 * third boom with three generators of 0.41 by 0.51 m, and two 10 m whip antennas. Angles of the
 * booms, instrument shapes and colours are approximate. Modelled in metres, with the antenna
 * pointing along +y.
 */

const METRES_TO_KM = 0.001;
/** Faint fill so that the unlit side stays visible, as on the planets. */
const FILL = 0.09;
const UP = new Vector3(0, 1, 0);

export interface Placement {
  /** Render space, km. */
  readonly position: Vec3;
  /** Any length. */
  readonly towardsEarth: Vec3;
  /** The same light level as every other surface gets; see exposure.ts. */
  readonly sunlight: number;
}

export interface SpacecraftModel {
  readonly group: Group;
  /** Moves the model for this frame, or hides it. */
  readonly place: (placement: Placement | undefined) => void;
  readonly dispose: () => void;
}

export function createVoyager(): SpacecraftModel {
  const material = (color: string, roughness: number, metalness: number) =>
    new MeshStandardMaterial({ color, roughness, metalness, side: DoubleSide });
  // Low metalness: without an environment to reflect, metal would be black.
  const white = material('#e4e2dc', 0.7, 0);
  const foil = material('#2b2a2c', 0.45, 0.25);
  const gold = material('#c9992e', 0.35, 0.3);
  const metal = material('#a5a6a8', 0.5, 0.2);
  const materials = [white, foil, gold, metal];
  const axis = new Vector3();
  const base = materials.map((m) => m.color.clone());

  const group = new Group();
  const geometries: BufferGeometry[] = [];
  const place = (
    geometry: BufferGeometry, surface: MeshStandardMaterial, at: readonly [number, number, number],
  ): Mesh => {
    geometries.push(geometry);
    const mesh = new Mesh(geometry, surface);
    mesh.position.set(...at);
    group.add(mesh);
    return mesh;
  };
  /** A thin rod between two points. */
  const rod = (from: Vector3, to: Vector3, radius: number, surface: MeshStandardMaterial) => {
    const along = to.clone().sub(from);
    const { x, y, z } = from.clone().add(to).multiplyScalar(0.5);
    place(new CylinderGeometry(radius, radius, along.length(), 6), surface, [x, y, z])
      .quaternion.setFromUnitVectors(UP, along.normalize());
  };
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

  place(new CylinderGeometry(0.89, 0.89, 0.47, 10), foil, [0, 0, 0]);
  // The antenna is a paraboloid with its subreflector on three struts.
  const profile = Array.from({ length: 17 }, (_, i) => {
    const r = (i / 16) * 1.83;
    return new Vector2(r, 0.55 + (r * r) / (4 * 1.24));
  });
  place(new LatheGeometry(profile, 48), white, [0, 0, 0]);
  place(new CylinderGeometry(0.28, 0.2, 0.12, 20), white, [0, 1.72, 0]);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 0.4;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    rod(v(c * 1.05, 0.78, s * 1.05), v(c * 0.24, 1.7, s * 0.24), 0.018, metal);
    rod(v(c * 0.7, 0.2, s * 0.7), v(c * 0.9, 0.72, s * 0.9), 0.025, metal);
  }
  // Golden Record, 12 inches across, on the side of the bus.
  place(new CylinderGeometry(0.152, 0.152, 0.03, 28), gold, [0, 0, 0.865]).rotation.x = Math.PI / 2;

  // Magnetometer boom, and the science boom on the opposite side.
  rod(v(-0.85, 0, 0), v(-13.4, -0.4, 0), 0.035, metal);
  for (const x of [-7.4, -13.4]) place(new BoxGeometry(0.16, 0.16, 0.16), white, [x, -0.03 * -x, 0]);
  rod(v(0.85, 0.1, 0), v(3.3, 0.35, 0), 0.05, metal);
  rod(v(0.85, -0.15, 0), v(3.3, 0.25, 0), 0.03, metal);
  place(new BoxGeometry(0.5, 0.36, 0.42), foil, [3.5, 0.2, 0]);
  for (const [z, radius, size] of [[-0.14, 0.12, 0.85], [0.14, 0.1, 0.6]] as const) {
    place(new CylinderGeometry(radius, radius, size, 18), white, [3.55, -0.25, z]);
  }
  place(new CylinderGeometry(0.25, 0.16, 0.22, 20), gold, [3.5, 0.5, 0.05]);
  place(new BoxGeometry(0.3, 0.26, 0.3), white, [2.1, 0.45, 0]);

  // Three generators in a row, on a boom down and away from the instruments.
  const boom = v(-0.55, -0.45, -0.7).normalize();
  const start = boom.clone().multiplyScalar(0.8);
  rod(start, boom.clone().multiplyScalar(1.7), 0.05, metal);
  for (let i = 0; i < 3; i++) {
    const { x, y, z } = boom.clone().multiplyScalar(2 + i * 0.58);
    place(new CylinderGeometry(0.203, 0.203, 0.508, 6), foil, [x, y, z])
      .quaternion.setFromUnitVectors(UP, boom);
  }

  // Whip antennas at right angles to each other.
  const root = v(-0.4, -0.3, 0.6);
  rod(root, root.clone().add(v(-0.5, -0.3, 0.81).normalize().multiplyScalar(10)), 0.007, metal);
  rod(root, root.clone().add(v(0.85, 0, 0.525).normalize().multiplyScalar(10)), 0.007, metal);
  // Fuel tank inside the ring of the bus.
  place(new SphereGeometry(0.36, 24, 16), metal, [0, -0.12, 0]);

  group.scale.setScalar(METRES_TO_KM);
  return {
    group,
    place: (placement) => {
      group.visible = placement !== undefined;
      if (!placement) return;
      group.position.set(...placement.position);
      group.quaternion.setFromUnitVectors(UP, axis.set(...placement.towardsEarth).normalize());
      materials.forEach((m, i) => {
        m.color.copy(base[i] ?? m.color).multiplyScalar(placement.sunlight);
        m.emissive.copy(m.color).multiplyScalar(FILL);
      });
    },
    dispose: () => {
      for (const resource of [...materials, ...geometries]) resource.dispose();
    },
  };
}
