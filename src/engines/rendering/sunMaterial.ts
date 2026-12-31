import { AdditiveBlending, BackSide, ShaderMaterial, Vector4, type DataTexture } from 'three';
import { MAX_GROUPS, MAX_SPOTS } from './sunspots';

/*
 * The Sun as a filtered solar telescope might show it. Limb darkening, spot places and spot
 * areas are measured. Colour, the size of the convection cells, prominences and the corona are
 * illustrative: in plain white light the disc is almost smooth and the corona a million times
 * fainter. `filter` fades all of that out when the camera is not exposed for the Sun.
 */

export const MAX_FLARES = 4;
/** Radius of the sphere that carries the corona, in solar radii. */
export const CORONA_RADIUS = 5;

export function createSunUniforms(spots: DataTexture) {
  return {
    level: { value: 1 },
    filterAmount: { value: 1 },
    time: { value: 0 },
    spots: { value: spots },
    groupCount: { value: 0 },
    /** Direction in the Sun's axes, and brightness. */
    flares: { value: Array.from({ length: MAX_FLARES }, () => new Vector4()) },
  };
}
export type SunUniforms = ReturnType<typeof createSunUniforms>;

/** Needs a `time` uniform. */
const NOISE = /* glsl */ `
  float hash3(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = p - i;
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x),
          mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x),
          mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  // Bubbling cells: two layers of noise moving through each other.
  float cells(vec3 p, float speed) {
    vec3 drift = vec3(0.31, 0.17, -0.23) * time * speed;
    return abs(noise(p + drift) + noise(p * 1.13 - drift + 19.7) - 1.0);
  }`;

export function createSunMaterial(uniforms: SunUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vNormalWorld;
      varying vec3 vWorld;
      varying vec3 vLocal;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vLocal = position;
        vNormalWorld = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * world;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float level;
      uniform float filterAmount;
      uniform float time;
      uniform highp sampler2D spots;
      uniform int groupCount;
      uniform vec4 flares[${MAX_FLARES}];
      varying vec3 vNormalWorld;
      varying vec3 vWorld;
      varying vec3 vLocal;
      ${NOISE}

      void main() {
        #include <logdepthbuf_fragment>
        vec3 p = normalize(vLocal);
        float mu = clamp(-dot(normalize(vWorld), normalize(vNormalWorld)), 0.0, 1.0);
        float darkening = 0.3 + 0.93 * mu - 0.23 * mu * mu;

        // Umbra and penumbra from the recorded groups, and the bright faculae around them.
        float spot = 1.0;
        float faculae = 0.0;
        for (int g = 0; g < min(groupCount, ${MAX_GROUPS}); g++) {
          vec4 group = texelFetch(spots, ivec2(0, g), 0);
          float reach = group.w * 1.5 + 0.05;
          vec3 offset = p - group.xyz;
          if (dot(offset, offset) > reach * reach) continue;
          vec3 west = normalize(vec3(group.z, 0.0, -group.x));
          vec2 at = vec2(dot(p, west), dot(p, cross(group.xyz, west)));
          float away = length(at) / reach;
          faculae = max(faculae, smoothstep(1.0, 0.2, away + 0.8 * noise(p * 38.0) - 0.4));
          for (int s = 1; s <= ${MAX_SPOTS}; s++) {
            vec3 shape = texelFetch(spots, ivec2(s, g), 0).xyz;
            if (shape.z <= 0.0) break;
            vec2 d = (at - shape.xy) / shape.z;
            float r = length(d);
            if (r > 1.6) continue;
            // Ragged edges, and fine threads that point away from the umbra.
            float wobble = noise(vec3(d * 2.2, float(s + g * 17)));
            float threads = noise(vec3(d / max(r, 0.05) * 14.0, r * 1.5 + float(s)));
            r *= 0.8 + 0.4 * wobble;
            float penumbra = smoothstep(1.06, 0.9, r + 0.14 * (threads - 0.5));
            float umbra = smoothstep(0.5, 0.34, r + 0.08 * (threads - 0.5));
            // Spots below about 15 millionths are pores, without a penumbra.
            penumbra *= mix(0.6, 1.0, smoothstep(0.004, 0.008, shape.z));
            spot = min(spot, mix(1.0, mix(0.6 + 0.2 * threads, 0.14, umbra), penumbra));
          }
        }

        vec3 whiteLight = vec3(1.0, 0.95, 0.88) * darkening * spot;
        vec3 color = whiteLight;
        if (filterAmount > 0.0) {
          float broad = noise(p * 5.0 + time * 0.012);
          float web = cells(p * 26.0 + broad * 2.0, 0.10);
          float grain = cells(p * 85.0 + broad * 3.0, 0.22);
          // Fine cells would shimmer once they are smaller than a pixel.
          float pixel = length(fwidth(p));
          grain = mix(grain, 0.32, smoothstep(0.004, 0.012, pixel));
          web = mix(web, 0.32, smoothstep(0.015, 0.04, pixel));
          if (pixel < 0.003) {
            float fine = cells(p * 270.0 + broad * 4.0, 0.4) - 0.32;
            grain += 0.75 * fine * smoothstep(0.003, 0.001, pixel);
            fine = cells(p * 800.0 + broad * 5.0, 0.7) - 0.32;
            grain += 0.6 * fine * smoothstep(0.0011, 0.0004, pixel);
          }
          float heat = 0.5 + 0.5 * (broad - 0.5) - 0.55 * (web - 0.32) - 0.5 * (grain - 0.32);
          heat += faculae * (0.08 + 0.45 * cells(p * 60.0, 0.05));
          // The texture stops at orange, so nothing but a recorded spot looks dark.
          vec3 hot = mix(vec3(0.45, 0.098, 0.01), vec3(0.62, 0.17, 0.018), smoothstep(0.1, 0.5, heat));
          hot = mix(hot, vec3(0.96, 0.37, 0.055), smoothstep(0.45, 1.1, heat));
          hot *= mix(0.5, 1.0, darkening) * vec3(pow(spot, 1.4), spot * spot, spot * spot);
          // The thin chromosphere glows red at the edge.
          hot += vec3(0.8, 0.13, 0.015) * pow(1.0 - mu, 4.0) * 0.7;
          color = mix(whiteLight, hot, filterAmount);

          for (int f = 0; f < ${MAX_FLARES}; f++) {
            float power = flares[f].w;
            if (power <= 0.0) continue;
            vec3 center = flares[f].xyz;
            vec3 west = normalize(vec3(center.z, 0.0, -center.x));
            vec2 at = vec2(dot(p, west), dot(p, cross(center, west)));
            if (dot(p, center) < 0.5) continue;
            // Two bright ribbons where the loops of the flare meet the surface.
            float size = 0.03 + 0.05 * power;
            float bend = (noise(vec3(at.yy * 40.0, time * 0.15)) - 0.5) * size * 0.7;
            float gap = (abs(at.x + bend) - size * 0.45) / (size * 0.16);
            float ribbons = exp(-gap * gap) * smoothstep(size * 1.6, size * 0.5, abs(at.y));
            float halo = exp(-dot(at, at) / (size * size * 2.5));
            color += (vec3(6.5, 4.2, 2.3) * ribbons + vec3(1.3, 0.42, 0.09) * halo) * power * filterAmount;
          }
        }
        gl_FragColor = vec4(color * level, 1.0);
      }`,
  });
}

/** Glow, streamers and prominences around the disc. Drawn on the inside of a large sphere. */
export function createCoronaMaterial(uniforms: SunUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    side: BackSide,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform mat4 modelMatrix;
      uniform float level;
      uniform float filterAmount;
      uniform float time;
      varying vec3 vWorld;
      ${NOISE}
      void main() {
        #include <logdepthbuf_fragment>
        // The camera is the origin. Find where this ray passes closest to the Sun's centre.
        vec3 center = modelMatrix[3].xyz;
        vec3 ray = normalize(vWorld);
        float along = dot(center, ray);
        if (along < 0.0) discard;
        vec3 nearest = ray * along - center;
        vec3 local = ${CORONA_RADIUS.toFixed(1)} * vec3(
          dot(nearest, modelMatrix[0].xyz) / dot(modelMatrix[0].xyz, modelMatrix[0].xyz),
          dot(nearest, modelMatrix[1].xyz) / dot(modelMatrix[1].xyz, modelMatrix[1].xyz),
          dot(nearest, modelMatrix[2].xyz) / dot(modelMatrix[2].xyz, modelMatrix[2].xyz));
        float r = length(local);
        float height = max(r - 1.0, 0.0);
        vec3 around = local / r;

        float streamers = noise(around * 3.5 + 4.0) * 0.6 + noise(around * 11.0) * 0.4;
        float rays = 0.35 + 1.3 * smoothstep(0.25, 0.8, streamers);
        vec3 light = vec3(1.0, 0.26, 0.045) * exp(-height / 0.045) * 0.3;
        light += vec3(1.0, 0.36, 0.1) * exp(-height / 0.24) * 0.075 * rays;
        light += vec3(1.0, 0.5, 0.22) * exp(-height / 0.8) * 0.014 * rays * rays;

        // Prominences: slow arches of cooler gas, made of rising threads.
        if (height < 0.35) {
          float sites = smoothstep(0.62, 0.86, noise(around * 6.5 + vec3(0.0, time * 0.004, 9.0)));
          float lift = noise(vec3(around.xy * 9.0, around.z * 9.0 + time * 0.02));
          float threads = cells(around * 34.0 + vec3(height * 30.0), 0.12);
          float top = 0.05 + 0.13 * lift;
          light += vec3(0.9, 0.14, 0.018) * sites * (1.15 - 1.5 * threads)
            * smoothstep(top, top * 0.3, height);
          float spicules = noise(around * 150.0 + time * 0.12);
          light += vec3(0.6, 0.11, 0.015) * exp(-height / (0.002 + 0.007 * spicules));
        }
        // Reach zero before the edge of the sphere.
        light *= smoothstep(${(CORONA_RADIUS - 0.5).toFixed(1)}, 2.0, r);
        gl_FragColor = vec4(light * level * filterAmount, 1.0);
      }`,
  });
}
