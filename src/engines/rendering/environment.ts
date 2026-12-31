import {
  BackSide, Color, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry,
  type Texture, type WebGLRenderer,
} from 'three';

export interface Environment {
  readonly texture: Texture;
  readonly dispose: () => void;
}

/**
 * What metal and paint reflect: a glowing planet below (-y) and dark space above. Sunlight
 * itself comes from the scene's light. The glow is a smooth stand-in, not a picture of the planet.
 */
export function createEnvironment(renderer: WebGLRenderer, planet: string, space: number): Environment {
  const material = new ShaderMaterial({
    side: BackSide,
    uniforms: { planet: { value: new Color(planet) }, space: { value: space } },
    vertexShader: 'varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 planet;
      uniform float space;
      varying vec3 vDirection;
      void main() {
        vec3 d = normalize(vDirection);
        float ground = smoothstep(0.02, -0.12, d.y);
        float bands = 0.82 + 0.18 * sin(d.y * 26.0 + 2.0 * sin(d.x * 3.0));
        float rim = exp(-abs(d.y + 0.04) * 16.0);
        // Soft panels of light above keep edges readable against black space.
        float key = smoothstep(0.72, 0.95, dot(d, normalize(vec3(0.6, 0.65, 0.4))));
        vec3 sky = vec3(0.75, 0.85, 1.0) * space * (0.35 + 3.0 * key);
        gl_FragColor = vec4(mix(sky, planet * bands, ground) + planet * rim * 0.5, 1.0);
      }`,
  });
  const geometry = new SphereGeometry(10, 48, 32);
  const scene = new Scene();
  scene.add(new Mesh(geometry, material));
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.01);
  generator.dispose();
  geometry.dispose();
  material.dispose();
  return { texture: target.texture, dispose: () => target.dispose() };
}
