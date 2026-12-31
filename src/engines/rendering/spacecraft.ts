import {
  Color, Group, Mesh, MeshStandardMaterial, Vector3, type Material, type Object3D, type WebGLRenderer,
} from 'three';
import type { Vec3 } from '../coordinates/vec3';
import models from './data/models.json';
import { createEnvironment, type Environment } from './environment';

/*
 * Voyager 2 from NASA's own 3D model, in metres, with the antenna pointing along +y. The file
 * gives shapes and colours only. How each surface shines is derived from its colour here: dark
 * parts are glossy blankets, yellow ones are metal, and white ones are paint.
 */

const METRES_TO_KM = 0.001;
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
  /** Moves the model for this frame, or hides it. The first call that shows it loads the file. */
  readonly place: (placement: Placement | undefined) => void;
  readonly dispose: () => void;
}

/** Sets shine from the colour map, because the source model has none. */
function addSurfaceDetail(material: MeshStandardMaterial): void {
  if (!material.map) return;
  material.map.anisotropy = 8;
  material.bumpMap = material.map;
  material.bumpScale = 1.5;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      /* glsl */ `#include <metalnessmap_fragment>
      vec3 paint = sampledDiffuseColor.rgb;
      float light = dot(paint, vec3(0.2126, 0.7152, 0.0722));
      float strongest = max(paint.r, max(paint.g, paint.b));
      float saturation = (strongest - min(paint.r, min(paint.g, paint.b))) / max(strongest, 0.01);
      float yellow = smoothstep(0.35, 0.6, saturation) * smoothstep(0.08, 0.2, light);
      float blanket = 1.0 - smoothstep(0.02, 0.16, light);
      metalnessFactor = max(yellow * 0.95, blanket * 0.6);
      roughnessFactor = mix(mix(0.62, 0.3, blanket), 0.28, yellow);`,
    );
  };
}

export function disposeModel(root: Object3D): void {
  const materials = new Set<Material>();
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    (object as Mesh).geometry.dispose();
    for (const material of [object.material as Material | Material[]].flat()) materials.add(material);
  });
  for (const material of materials) {
    if (material instanceof MeshStandardMaterial) material.map?.dispose();
    material.dispose();
  }
}

export function createVoyager(renderer: WebGLRenderer, onFail: () => void): SpacecraftModel {
  const group = new Group();
  group.scale.setScalar(METRES_TO_KM);
  const surfaces: { material: MeshStandardMaterial; color: Color }[] = [];
  const axis = new Vector3();
  let environment: Environment | undefined;
  let loading = false;
  let disposed = false;

  const load = async () => {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + models.voyager.file);
    if (disposed) return disposeModel(gltf.scene);
    environment = createEnvironment(renderer, '#8f8578', 0.16);
    const { texture } = environment;
    gltf.scene.traverse((object) => {
      if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return;
      const { material } = object;
      if (surfaces.some((s) => s.material === material)) return;
      addSurfaceDetail(material);
      material.envMap = texture;
      surfaces.push({ material, color: material.color.clone() });
    });
    group.add(gltf.scene);
  };

  return {
    group,
    place: (placement) => {
      group.visible = placement !== undefined;
      if (!placement) return;
      if (!loading) {
        loading = true;
        load().catch((error: unknown) => {
          console.error(error);
          onFail();
        });
      }
      group.position.set(...placement.position);
      group.quaternion.setFromUnitVectors(UP, axis.set(...placement.towardsEarth).normalize());
      for (const { material, color } of surfaces) {
        material.color.copy(color).multiplyScalar(placement.sunlight);
        material.envMapIntensity = 0.9;
      }
    },
    dispose: () => {
      disposed = true;
      environment?.dispose();
      disposeModel(group);
    },
  };
}
