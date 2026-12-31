import {
  CustomBlending,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  OneFactor,
  OneMinusSrcAlphaFactor,
  RedFormat,
  RingGeometry,
  ShaderMaterial,
} from 'three';
import physical from '../astronomy/data/physical.json';
import profile from './data/saturnRings.json';
import { SUN_IRRADIANCE, VISIBLE_SUN, type SunlightUniforms } from './sunlight';

const SATURN_EQUATORIAL_KM = physical.bodies.saturn.equatorialRadiusKm;
/** Ring edges in equatorial radii, which is the unit of Saturn's mesh. */
export const RING_INNER = profile.innerKm / SATURN_EQUATORIAL_KM;
export const RING_OUTER = profile.outerKm / SATURN_EQUATORIAL_KM;

/** Normal optical depth measured at a distance from Saturn's centre. */
export function ringOpticalDepth(radiusKm: number): number {
  const { innerKm, outerKm, transmission } = profile;
  const index = Math.round(((radiusKm - innerKm) / (outerKm - innerKm)) * (transmission.length - 1));
  const value = transmission[index];
  // The profile is stored in 8 bits, so nothing above 5.5 can be told from opaque.
  return value === undefined ? 0 : -Math.log(Math.max(value, 1) / 255);
}

/** Transmission of light straight through the rings, against radius. */
export function createRingTexture(): DataTexture {
  const data = Uint8Array.from(profile.transmission);
  const texture = new DataTexture(data, data.length, 1, RedFormat);
  // Rows of single bytes are not a multiple of four long.
  texture.unpackAlignment = 1;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 16;
  texture.needsUpdate = true;
  return texture;
}

/** Optical depth where a point of the ring plane lies `r` equatorial radii out. */
export const RING_DEPTH = /* glsl */ `
  uniform sampler2D ringMap;
  float ringDepth(float r) {
    float u = (r - ${RING_INNER.toFixed(6)}) / ${(RING_OUTER - RING_INNER).toFixed(6)};
    if (u < 0.0 || u > 1.0) return 0.0;
    return -log(max(texture2D(ringMap, vec2(u, 0.5)).r, 0.004));
  }`;

export function createRingGeometry(): RingGeometry {
  const geometry = new RingGeometry(RING_INNER, RING_OUTER, 256, 1);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/**
 * Light scattered once by a flat layer of particles. The reflected and transmitted forms
 * differ, so the unlit side shows thin rings bright and dense rings dark, as Cassini saw.
 * Particle reflectance follows the NASA fact sheet; the tint is illustrative.
 */
export function createRingMaterial(sunlight: SunlightUniforms, map: DataTexture): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...sunlight, ringMap: { value: map } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vLocal;
      varying vec3 vWorld;
      varying vec3 vNorth;
      void main() {
        vLocal = position;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNorth = mat3(modelMatrix) * vec3(0.0, 1.0, 0.0);
        gl_Position = projectionMatrix * viewMatrix * world;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${VISIBLE_SUN}
      ${RING_DEPTH}
      varying vec3 vLocal;
      varying vec3 vWorld;
      varying vec3 vNorth;

      void main() {
        #include <logdepthbuf_fragment>
        float r = length(vLocal);
        float tau = ringDepth(r);
        float towardsViewer = -dot(normalize(vWorld), normalize(vNorth));
        float mu = max(abs(towardsViewer), 0.01);
        float mu0 = max(abs(sunElevation), 0.005);
        float opacity = 1.0 - exp(-tau / mu);

        float scattered;
        if (towardsViewer * sunElevation > 0.0) {
          scattered = mu0 / (mu + mu0) * (1.0 - exp(-tau * (1.0 / mu + 1.0 / mu0)));
        } else {
          float gap = mu - mu0;
          scattered = abs(gap) < 0.001
            ? tau / mu * exp(-tau / mu)
            : mu0 / gap * (exp(-tau / mu) - exp(-tau / mu0));
        }
        // Reflectance of the C ring and Cassini Division, then of the A and B rings.
        float reflectance = mix(0.2, 0.55, smoothstep(0.15, 0.7, tau));
        vec3 tint = mix(vec3(0.95, 0.93, 0.9), vec3(1.0, 0.89, 0.74), smoothstep(0.3, 1.5, tau));

        // Saturn is a unit sphere in this frame, so its shadow is a ray and sphere test.
        vec3 sun = normalize(sunLocal);
        float along = dot(vLocal, sun);
        float miss = sqrt(max(dot(vLocal, vLocal) - along * along, 0.0));
        float lit = along < 0.0 ? smoothstep(0.998, 1.002, miss) : 1.0;

        // Particles seen at small phase angles are far brighter than isotropic scatterers.
        const float BACKSCATTER = 4.0;
        vec3 light = tint * reflectance * BACKSCATTER / 4.0 * scattered * lit
          * ${(SUN_IRRADIANCE / Math.PI).toFixed(3)} * sunlight;
        gl_FragColor = vec4(light, opacity);
      }`,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
}
