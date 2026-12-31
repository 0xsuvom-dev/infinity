import { MeshStandardMaterial, Vector3, type Material } from 'three';

/**
 * Copper light on a Moon in Earth's umbra. Illustrative: real refracted sunlight is
 * thousands of times fainter than this and would need HDR exposure to show.
 */
const REFRACTED_LIGHT = 0.07;

export interface EclipseUniforms {
  /** Km from the centre of the lit body, in render axes. */
  sunOffset: { value: Vector3 };
  occluderOffset: { value: Vector3 };
  sunRadius: { value: number };
  /** 0 turns eclipses off. */
  occluderRadius: { value: number };
}

/** Uniforms of a material made by `createEclipseMaterial`, or undefined for any other. */
export function eclipseUniforms(material: Material | Material[]): EclipseUniforms | undefined {
  return Array.isArray(material)
    ? undefined
    : (material.userData['eclipse'] as EclipseUniforms | undefined);
}

/**
 * Standard material whose sunlight is scaled by the visible fraction of the Sun's disc,
 * found per pixel as the overlap of two circles. This gives a true umbra and penumbra
 * without shadow maps, which cannot span these distances. `refracts` adds the red glow of
 * sunlight bent through an atmosphere around the occluder.
 */
export function createEclipseMaterial(color: string, refracts: boolean): MeshStandardMaterial {
  const uniforms: EclipseUniforms = {
    sunOffset: { value: new Vector3() },
    occluderOffset: { value: new Vector3() },
    sunRadius: { value: 1 },
    occluderRadius: { value: 0 },
  };
  const material = new MeshStandardMaterial({ color, roughness: 1 });
  material.userData['eclipse'] = uniforms;
  // three.js keys programs on this callback's source, which hides the value of `refracts`.
  material.customProgramCacheKey = () => `eclipse-${refracts}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFromCenter;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFromCenter = mat3(modelMatrix) * position;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vFromCenter;
        uniform vec3 sunOffset;
        uniform vec3 occluderOffset;
        uniform float sunRadius;
        uniform float occluderRadius;

        float visibleSun() {
          if (occluderRadius <= 0.0) return 1.0;
          vec3 toSun = sunOffset - vFromCenter;
          vec3 toOccluder = occluderOffset - vFromCenter;
          float sunDistance = length(toSun);
          float occluderDistance = length(toOccluder);
          if (occluderDistance > sunDistance) return 1.0;
          // Angles are divided by the Sun's angular radius, so the Sun is a unit circle.
          float sunAngle = sunRadius / sunDistance;
          float r = occluderRadius / occluderDistance / sunAngle;
          float d = length(toSun / sunDistance - toOccluder / occluderDistance) / sunAngle;
          if (d >= 1.0 + r) return 1.0;
          if (d <= abs(1.0 - r)) return r >= 1.0 ? 0.0 : 1.0 - r * r;
          float a = acos(clamp((d * d + 1.0 - r * r) / (2.0 * d), -1.0, 1.0));
          float b = acos(clamp((d * d + r * r - 1.0) / (2.0 * d * r), -1.0, 1.0));
          float lens = a - 0.5 * sin(2.0 * a) + r * r * (b - 0.5 * sin(2.0 * b));
          return 1.0 - lens / PI;
        }`,
      )
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `#include <lights_fragment_end>
        float sunlight = visibleSun();
        reflectedLight.directDiffuse *= vec3(sunlight)
          + (1.0 - sunlight) * vec3(1.0, 0.33, 0.14) * ${(refracts ? REFRACTED_LIGHT : 0).toFixed(3)};
        reflectedLight.directSpecular *= sunlight;`,
      );
  };
  return material;
}
