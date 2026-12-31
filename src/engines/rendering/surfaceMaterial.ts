import { MeshStandardMaterial, Vector3, type Material, type Texture } from 'three';
import { BODIES, type BodyId } from '../astronomy/bodies';
import { sunlightLoss } from './atmosphere';
import { RING_DEPTH } from './rings';
import { VISIBLE_SUN, type SunlightUniforms } from './sunlight';

/**
 * Copper light on a Moon in Earth's umbra. Illustrative: real refracted sunlight is
 * thousands of times fainter, and the exposure stays set for the sunlit Moon.
 */
const REFRACTED_LIGHT = 0.15;
/** City lights are real places at an exaggerated brightness; true ones need a night exposure. */
const CITY_LIGHT = 0.5;

/** The uniforms a surface shares with its atmosphere and rings; undefined for the Sun. */
export const sunlightOf = (material: Material | Material[]): SunlightUniforms | undefined =>
  Array.isArray(material)
    ? undefined
    : (material.userData['sunlight'] as SunlightUniforms | undefined);

/**
 * Physically lit surface with eclipses and sunset colours. `ringMap` adds the shadow of
 * Saturn's rings.
 */
export function createSurfaceMaterial(
  id: BodyId,
  sunlight: SunlightUniforms,
  ringMap?: Texture,
): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: BODIES[id].color, roughness: 1 });
  // The colour gives the hue; its brightness is the measured albedo.
  const { r, g, b } = material.color;
  material.color.multiplyScalar(
    (BODIES[id].geometricAlbedo ?? 1) / (0.2126 * r + 0.7152 * g + 0.0722 * b),
  );
  const uniforms = {
    ...sunlight,
    airDepth: { value: new Vector3(...sunlightLoss(id)) },
    layers: { value: null as Texture | null },
    ringMap: { value: ringMap ?? null },
  };
  material.defines = {
    ...material.defines,
    REFRACTED: (id === 'moon' ? REFRACTED_LIGHT : 0).toFixed(3),
    ...(ringMap && { RINGS: '' }),
  };
  material.userData['layers'] = uniforms.layers;
  material.userData['sunlight'] = sunlight;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFromCenter;\nvarying vec3 vLocal;\nvarying vec2 vMap;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFromCenter = mat3(modelMatrix) * position;\nvLocal = position;\nvMap = uv;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vFromCenter;
        varying vec3 vLocal;
        varying vec2 vMap;
        ${VISIBLE_SUN}
        uniform vec3 airDepth;
        #ifdef LAYERS
          uniform sampler2D layers;
        #endif
        #ifdef RINGS
          ${RING_DEPTH}
        #endif`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        #ifdef LAYERS
          vec3 layer = texture2D(layers, vMap).rgb;
          float cloud = smoothstep(0.04, 1.0, layer.g);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8), cloud);
        #endif`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        #ifdef LAYERS
          roughnessFactor = mix(1.0, 0.42, layer.b * (1.0 - cloud));
        #endif`,
      )
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `#include <lights_fragment_end>
        vec3 up = normalize(vFromCenter);
        float elevation = dot(up, normalize(sunOffset - vFromCenter));
        // Air mass of Kasten and Young, 1989.
        float airmass = 1.0 / (max(elevation, 0.0)
          + 0.50572 * pow(degrees(asin(clamp(elevation, 0.0, 1.0))) + 6.07995, -1.6364));
        float seen = visibleSun(vFromCenter);
        vec3 direct = (vec3(seen) + (1.0 - seen) * vec3(1.0, 0.33, 0.14) * REFRACTED)
          * sunlight * exp(-airDepth * airmass);
        #ifdef RINGS
          vec3 towardsSun = normalize(sunLocal);
          float reach = -vLocal.y / towardsSun.y;
          if (reach > 0.0) {
            direct *= exp(-ringDepth(length(vLocal.xz + reach * towardsSun.xz))
              / max(abs(sunElevation), 0.005));
          }
        #endif
        reflectedLight.directDiffuse *= direct;
        reflectedLight.directSpecular *= direct;
        #ifdef LAYERS
          float night = smoothstep(0.02, -0.12, elevation);
          totalEmissiveRadiance += vec3(1.0, 0.72, 0.4) * ${CITY_LIGHT.toFixed(2)}
            * smoothstep(0.08, 1.0, layer.r) * night * (1.0 - 0.8 * cloud);
        #endif`,
      );
  };
  return material;
}

/**
 * Replaces the flat colour. `gain` scales the map to the body's measured reflectance.
 * `layers` holds Earth's city lights, cloud opacity and water in red, green and blue.
 */
export function applyMap(
  material: MeshStandardMaterial,
  map: Texture,
  gain: number,
  layers?: Texture,
): void {
  material.map = map;
  material.color.setScalar(gain);
  if (layers) {
    (material.userData['layers'] as { value: Texture }).value = layers;
    material.defines = { ...material.defines, LAYERS: '' };
  }
  material.needsUpdate = true;
}
