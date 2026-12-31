import { ShaderMaterial } from 'three';

/** The solar disc in white light, with measured limb darkening near 550 nm. */
export function createSunMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { level: { value: 1 } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vNormalWorld;
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormalWorld = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * world;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float level;
      varying vec3 vNormalWorld;
      varying vec3 vWorld;
      void main() {
        #include <logdepthbuf_fragment>
        float mu = clamp(-dot(normalize(vWorld), normalize(vNormalWorld)), 0.0, 1.0);
        float darkening = 0.3 + 0.93 * mu - 0.23 * mu * mu;
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.88) * level * darkening, 1.0);
      }`,
  });
}
