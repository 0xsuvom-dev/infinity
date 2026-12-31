import { Vector3 } from 'three';

/** Illumination of one body, shared by its surface, atmosphere and rings. */
export interface SunlightUniforms {
  /** Km from the body's centre, in render axes. */
  sunOffset: { value: Vector3 };
  occluderOffset: { value: Vector3 };
  sunRadius: { value: number };
  /** 0 turns eclipses off. */
  occluderRadius: { value: number };
  /** Exposed sunlight, relative to white at 1 AU. */
  sunlight: { value: number };
  /**
   * Direction to the Sun in the body's unit frame, where the oblate body is a unit sphere
   * and y is north. Not normalized.
   */
  sunLocal: { value: Vector3 };
  /** Sine of the Sun's elevation above the equatorial (and ring) plane. */
  sunElevation: { value: number };
}

export const createSunlightUniforms = (): SunlightUniforms => ({
  sunOffset: { value: new Vector3(1, 0, 0) },
  occluderOffset: { value: new Vector3() },
  sunRadius: { value: 1 },
  occluderRadius: { value: 0 },
  sunlight: { value: 1 },
  sunLocal: { value: new Vector3(1, 0, 0) },
  sunElevation: { value: 1 },
});

/** Irradiance of the scene's sunlight before `sunlight` scales it. White then displays as 1. */
export const SUN_IRRADIANCE = Math.PI;

/**
 * Visible fraction of the Sun's disc from a point, as the overlap of two circles. This gives
 * a true umbra and penumbra without shadow maps, which cannot span these distances.
 */
export const VISIBLE_SUN = /* glsl */ `
  uniform vec3 sunOffset;
  uniform vec3 occluderOffset;
  uniform float sunRadius;
  uniform float occluderRadius;
  uniform float sunlight;
  uniform vec3 sunLocal;
  uniform float sunElevation;

  float visibleSun(vec3 fromCenter) {
    if (occluderRadius <= 0.0) return 1.0;
    vec3 toSun = sunOffset - fromCenter;
    vec3 toOccluder = occluderOffset - fromCenter;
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
    return 1.0 - lens / 3.14159265;
  }`;
