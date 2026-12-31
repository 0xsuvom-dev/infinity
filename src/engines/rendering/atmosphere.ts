import { CustomBlending, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from 'three';
import { BODIES, type BodyId } from '../astronomy/bodies';
import { SUN_IRRADIANCE, VISIBLE_SUN, type SunlightUniforms } from './sunlight';

type Rgb = readonly [number, number, number];

/** Coefficients are per km at the surface, for red, green and blue light. */
interface Atmosphere {
  topKm: number;
  /** Molecules: scattering, and absorption that is treated as mixed with them. */
  gasScattering: Rgb;
  gasAbsorption: Rgb;
  gasHeightKm: number;
  /** Aerosol: scattering, total extinction and forward-scattering asymmetry. */
  hazeScattering: Rgb;
  hazeExtinction: Rgb;
  hazeHeightKm: number;
  hazeAsymmetry: number;
}

/** Sources and the values that are illustrative are listed in docs/DATA_SOURCES.md. */
export const ATMOSPHERES: Partial<Record<BodyId, Atmosphere>> = {
  // Hillaire 2020. Ozone's 15 km column is spread over the 8 km gas scale height.
  earth: {
    topKm: 80,
    gasScattering: [5.802e-3, 13.558e-3, 33.1e-3],
    gasAbsorption: [1.219e-3, 3.527e-3, 0.159e-3],
    gasHeightKm: 8,
    hazeScattering: [3.996e-3, 3.996e-3, 3.996e-3],
    hazeExtinction: [4.44e-3, 4.44e-3, 4.44e-3],
    hazeHeightKm: 1.2,
    hazeAsymmetry: 0.8,
  },
  // Dust with a vertical optical depth of 0.4. Its colour is illustrative.
  mars: {
    topKm: 75,
    gasScattering: [0, 0, 0],
    gasAbsorption: [0, 0, 0],
    gasHeightKm: 11,
    hazeScattering: [0.0345, 0.0309, 0.0255],
    hazeExtinction: [0.0364, 0.0364, 0.0364],
    hazeHeightKm: 11,
    hazeAsymmetry: 0.63,
  },
  // Haze above the cloud tops, which are drawn as the surface. Vertical optical depth 0.2.
  venus: {
    topKm: 25,
    gasScattering: [0, 0, 0],
    gasAbsorption: [0, 0, 0],
    gasHeightKm: 3.6,
    hazeScattering: [0.0555, 0.0545, 0.0517],
    hazeExtinction: [0.0556, 0.0556, 0.0556],
    hazeHeightKm: 3.6,
    hazeAsymmetry: 0.7,
  },
};

/**
 * Vertical optical depth that removes light on its way to the surface, which reddens the
 * terminator. About half of scattered light still arrives from the sky, so half is counted.
 */
export function sunlightLoss(id: BodyId): Rgb {
  const air = ATMOSPHERES[id];
  if (!air) return [0, 0, 0];
  const channel = (i: 0 | 1 | 2): number =>
    (air.gasScattering[i] / 2 + air.gasAbsorption[i]) * air.gasHeightKm +
    (air.hazeExtinction[i] - air.hazeScattering[i] / 2) * air.hazeHeightKm;
  return [channel(0), channel(1), channel(2)];
}

/** Radius of the shell mesh, in body radii. */
export const shellRadius = (id: BodyId): number =>
  1 + (ATMOSPHERES[id]?.topKm ?? 0) / BODIES[id].radiusKm;

/**
 * Single scattering, marched through a shell in the body's unit frame. Light scattered more
 * than once is left out, so twilight and thick haze are darker than in reality.
 */
export function createAtmosphereMaterial(
  id: BodyId,
  sunlight: SunlightUniforms,
  steps: number,
): ShaderMaterial | undefined {
  const air = ATMOSPHERES[id];
  if (!air) return undefined;
  const radius = BODIES[id].radiusKm;
  const perRadius = (c: Rgb) => ({ value: new Vector3(...c).multiplyScalar(radius) });
  return new ShaderMaterial({
    uniforms: {
      ...sunlight,
      gasScattering: perRadius(air.gasScattering),
      gasExtinction: perRadius([
        air.gasScattering[0] + air.gasAbsorption[0],
        air.gasScattering[1] + air.gasAbsorption[1],
        air.gasScattering[2] + air.gasAbsorption[2],
      ]),
      hazeScattering: perRadius(air.hazeScattering),
      hazeExtinction: perRadius(air.hazeExtinction),
      gasHeight: { value: air.gasHeightKm / radius },
      hazeHeight: { value: air.hazeHeightKm / radius },
      asymmetry: { value: air.hazeAsymmetry },
      top: { value: shellRadius(id) },
    },
    defines: { STEPS: steps },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float top;
      varying vec3 vLocal;
      varying vec3 vRay;
      void main() {
        vLocal = position * top;
        // The camera is the render origin, so a world position is also a view ray.
        vec4 world = modelMatrix * vec4(position, 1.0);
        vRay = inverse(mat3(modelMatrix)) * world.xyz * top;
        gl_Position = projectionMatrix * viewMatrix * world;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${VISIBLE_SUN}
      uniform vec3 gasScattering;
      uniform vec3 gasExtinction;
      uniform vec3 hazeScattering;
      uniform vec3 hazeExtinction;
      uniform float gasHeight;
      uniform float hazeHeight;
      uniform float asymmetry;
      uniform float top;
      uniform mat4 modelMatrix;
      varying vec3 vLocal;
      varying vec3 vRay;

      /** Density along a ray to space, relative to the surface, in scale heights (Schuler 2012). */
      float columnTo(float r, float cosine, float height) {
        float density = exp((1.0 - r) / height);
        float x = r / height;
        float c = sqrt(1.5707963 * x);
        if (cosine >= 0.0) return c / ((c - 1.0) * cosine + 1.0) * density;
        float sine = sqrt(max(1.0 - cosine * cosine, 0.0));
        float lowest = exp(min((1.0 - r * sine) / height, 40.0));
        return 2.0 * sqrt(1.5707963 * x * sine) * lowest
          - c / ((c - 1.0) * -cosine + 1.0) * density;
      }

      void main() {
        #include <logdepthbuf_fragment>
        vec3 ray = normalize(vRay);
        // Exact entry and exit: the mesh itself is only a polygonal shell.
        float along = dot(vLocal, ray);
        vec3 nearest = vLocal - along * ray;
        float miss2 = dot(nearest, nearest);
        if (miss2 >= top * top) discard;
        float halfChord = sqrt(top * top - miss2);
        float exit = miss2 < 1.0 ? -sqrt(1.0 - miss2) : halfChord;
        float stride = (exit + halfChord) / float(STEPS);

        vec3 sun = normalize(sunLocal);
        float cosine = dot(ray, sun);
        float g2 = asymmetry * asymmetry;
        float gasPhase = 3.0 / (16.0 * PI) * (1.0 + cosine * cosine);
        float hazePhase = (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * asymmetry * cosine, 1.5));

        vec3 light = vec3(0.0);
        vec3 depth = vec3(0.0);
        for (int i = 0; i < STEPS; i++) {
          vec3 p = nearest + ray * (-halfChord + (float(i) + 0.5) * stride);
          float r = length(p);
          float gas = exp((1.0 - r) / gasHeight) * stride;
          float haze = exp((1.0 - r) / hazeHeight) * stride;
          vec3 step = gasExtinction * gas + hazeExtinction * haze;
          float up = dot(p, sun) / r;
          vec3 sunDepth = gasExtinction * gasHeight * columnTo(r, up, gasHeight)
            + hazeExtinction * hazeHeight * columnTo(r, up, hazeHeight);
          light += (gasScattering * gas * gasPhase + hazeScattering * haze * hazePhase)
            * exp(-(depth + 0.5 * step + sunDepth));
          depth += step;
        }
        vec3 middle = mat3(modelMatrix) * (nearest + ray * min(exit, 0.0)) / top;
        light *= ${SUN_IRRADIANCE.toFixed(6)} * sunlight * visibleSun(middle);
        gl_FragColor = vec4(light, 1.0 - dot(exp(-depth), vec3(1.0 / 3.0)));
      }`,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
}
