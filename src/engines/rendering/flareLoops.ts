import {
  AdditiveBlending, BufferAttribute, DoubleSide, Matrix4, ShaderMaterial, TorusGeometry,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LOOPS = 13;

/** An arcade of glowing arches: they span local x and stand in a row along local z. */
export function createLoopGeometry(): BufferGeometry {
  const parts = Array.from({ length: LOOPS }, (_, i) => {
    const place = i / (LOOPS - 1) - 0.5;
    // Fixed variation, so that the row does not look machine made.
    const vary = Math.sin(i * 12.9898) * 0.5 + 0.5;
    const radius = 0.62 + 0.38 * Math.cos(place * 2.4) * (0.7 + 0.3 * vary);
    const torus = new TorusGeometry(radius, 0.009 + 0.012 * vary, 6, 40, Math.PI);
    torus.applyMatrix4(
      new Matrix4().makeRotationY((vary - 0.5) * 0.5).setPosition((vary - 0.5) * 0.2, 0, place * 2),
    );
    torus.setAttribute('phase', new BufferAttribute(
      new Float32Array(torus.getAttribute('position').count).fill(vary), 1,
    ));
    return torus;
  });
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

export function createLoopMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { power: { value: 0 }, time: { value: 0 } },
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute float phase;
      varying float vAlong;
      varying float vPhase;
      void main() {
        vAlong = uv.x;
        vPhase = phase;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float power;
      uniform float time;
      varying float vAlong;
      varying float vPhase;
      void main() {
        #include <logdepthbuf_fragment>
        float flow = 0.6 + 0.4 * sin(abs(vAlong - 0.5) * 24.0 + time * 1.6 + vPhase * 40.0);
        vec3 color = mix(vec3(1.6, 0.42, 0.07), vec3(4.0, 2.4, 1.1), power);
        gl_FragColor = vec4(color * flow * power, 1.0);
      }`,
  });
}
