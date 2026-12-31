import { Vector3, type PerspectiveCamera } from 'three';
import { BODY_IDS, type BodyId } from '../astronomy/bodies';
import { toRenderSpace } from '../coordinates/renderFrame';
import { length } from '../coordinates/vec3';
import type { Simulation } from '../universe/simulation';

/** DOM labels positioned by the render loop without re-rendering React. */
export const labelElements = new Map<BodyId, HTMLElement>();

/** Bodies larger than this on screen need no label. */
const MAX_LABELLED_RADIUS_PX = 90;
const MIN_LABEL_SPACING_PX = 28;
/** Space covered by the destination list (top left) and the side panel (right). */
const MENU = { width: 210, height: 440, sideWidth: 380 };

interface Projection {
  id: BodyId;
  x: number;
  y: number;
  radiusPx: number;
  distanceKm: number;
  onScreen: boolean;
  clearOfMenus: boolean;
}

const point = new Vector3();

export function updateLabels(
  sim: Simulation,
  camera: PerspectiveCamera,
  width: number,
  height: number,
): void {
  const pixelsPerRadian = height / 2 / Math.tan((camera.fov * Math.PI) / 360);
  const bodies = BODY_IDS.map((id): Projection => {
    const position = toRenderSpace(sim.display.positions[id], sim.cameraPosition);
    const distanceKm = length(position);
    point.set(...position).applyMatrix4(camera.matrixWorldInverse);
    const inFront = point.z < 0;
    point.applyMatrix4(camera.projectionMatrix);
    const x = ((point.x + 1) / 2) * width;
    const y = ((1 - point.y) / 2) * height;
    return {
      id,
      x,
      y,
      radiusPx: (sim.display.radii[id] / distanceKm) * pixelsPerRadian,
      distanceKm,
      onScreen: inFront && x > 0 && x < width && y > 0 && y < height,
      clearOfMenus: (x > MENU.width || y > MENU.height) && x < width - MENU.sideWidth,
    };
  });

  // The focused body and the Sun win overlaps, then larger discs.
  const rank = (b: Projection): number =>
    b.id === sim.camera.focus ? Infinity : b.id === 'sun' ? Number.MAX_VALUE : b.radiusPx;
  const placed: Projection[] = [];
  for (const body of [...bodies].sort((a, b) => rank(b) - rank(a))) {
    const element = labelElements.get(body.id);
    if (!element) continue;
    const gapTo = (other: Projection): number => Math.hypot(other.x - body.x, other.y - body.y);
    const visible =
      body.onScreen &&
      body.clearOfMenus &&
      body.radiusPx < MAX_LABELLED_RADIUS_PX &&
      placed.every((other) => gapTo(other) > MIN_LABEL_SPACING_PX) &&
      // Not hidden behind a nearer body.
      bodies.every(
        (other) =>
          !other.onScreen || other.distanceKm >= body.distanceKm || gapTo(other) > other.radiusPx,
      );
    element.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) continue;
    placed.push(body);
    element.style.transform = `translate(${body.x}px, ${body.y}px)`;
    element.style.setProperty('--body-radius', `${Math.max(body.radiusPx, 6)}px`);
  }
}
