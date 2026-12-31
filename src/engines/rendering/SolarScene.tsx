import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Vector3, type Mesh, type PerspectiveCamera, type PointLight } from 'three';
import { currentRate, useUiStore } from '../../stores/uiStore';
import { BODIES, BODY_IDS, type BodyId } from '../astronomy/bodies';
import { viewOffset } from '../camera/orbitCamera';
import { toRenderSpace } from '../coordinates/renderFrame';
import { length, ZERO } from '../coordinates/vec3';
import { simulation, stepSimulation } from '../universe/simulation';
import { labelElements } from './labelRegistry';
import { Starfield } from './Starfield';

/** Bodies larger than this on screen need no label. */
const MAX_LABELLED_RADIUS_PX = 90;
const MIN_LABEL_SPACING_PX = 28;
/** Order in which overlapping labels win. */
const LABEL_PRIORITY: readonly BodyId[] = ['sun', 'earth', 'moon'];

const projected = new Vector3();

function updateLabels(camera: PerspectiveCamera, width: number, height: number): void {
  const pixelsPerRadian = height / 2 / Math.tan((camera.fov * Math.PI) / 360);
  const placed: { x: number; y: number }[] = [];
  for (const id of LABEL_PRIORITY) {
    const element = labelElements.get(id);
    if (!element) continue;
    const position = toRenderSpace(simulation.positions[id], simulation.cameraPosition);
    projected.set(...position).applyMatrix4(camera.matrixWorldInverse);
    const inFront = projected.z < 0;
    projected.applyMatrix4(camera.projectionMatrix);
    const x = ((projected.x + 1) / 2) * width;
    const y = ((1 - projected.y) / 2) * height;
    const radiusPx = (BODIES[id].radiusKm / length(position)) * pixelsPerRadian;
    const visible =
      inFront &&
      x > 0 && x < width && y > 0 && y < height &&
      radiusPx < MAX_LABELLED_RADIUS_PX &&
      placed.every((p) => Math.hypot(p.x - x, p.y - y) > MIN_LABEL_SPACING_PX);
    element.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) continue;
    placed.push({ x, y });
    element.style.transform = `translate(${x}px, ${y}px)`;
    element.style.setProperty('--body-radius', `${Math.max(radiusPx, 6)}px`);
  }
}

export function SolarScene() {
  const meshes = useRef(new Map<BodyId, Mesh>());
  const sunlight = useRef<PointLight>(null);

  // One callback owns the frame, so simulation, camera and labels never disagree.
  useFrame(({ camera, gl, size }, delta) => {
    const ui = useUiStore.getState();
    if (stepSimulation(simulation, delta, currentRate(ui))) ui.stopAtTimeLimit();

    for (const [id, mesh] of meshes.current) {
      mesh.position.set(...toRenderSpace(simulation.positions[id], simulation.cameraPosition));
    }
    sunlight.current?.position.set(
      ...toRenderSpace(simulation.positions.sun, simulation.cameraPosition),
    );

    // The camera never leaves the render origin; only its orientation changes.
    const [x, y, z] = toRenderSpace(ZERO, viewOffset(simulation.camera));
    camera.position.set(0, 0, 0);
    camera.lookAt(x, y, z);
    camera.updateMatrixWorld();
    updateLabels(camera as PerspectiveCamera, size.width, size.height);

    simulation.frameStats.record(delta * 1000);
    // Counters from the previously rendered frame.
    simulation.drawCalls = gl.info.render.calls;
    simulation.triangles = gl.info.render.triangles;
  });

  return (
    <>
      <color attach="background" args={['#020304']} />
      <Starfield />
      {/* decay 0: exposure is constant with distance. Inverse-square light needs HDR exposure (Phase 2). */}
      <pointLight ref={sunlight} intensity={3.2} decay={0} color="#fff8ee" />
      <ambientLight intensity={0.03} />
      {BODY_IDS.map((id) => (
        <mesh
          key={id}
          scale={BODIES[id].radiusKm}
          ref={(mesh) => {
            if (!mesh) return;
            const map = meshes.current;
            map.set(id, mesh);
            return () => void map.delete(id);
          }}
        >
          <sphereGeometry args={[1, 128, 64]} />
          {id === 'sun' ? (
            <meshBasicMaterial color={BODIES[id].placeholderColor} toneMapped={false} />
          ) : (
            <meshStandardMaterial color={BODIES[id].placeholderColor} roughness={1} />
          )}
        </mesh>
      ))}
    </>
  );
}
