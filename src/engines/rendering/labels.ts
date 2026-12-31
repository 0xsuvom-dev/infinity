import { Vector3, type PerspectiveCamera } from 'three';
import { BODY_IDS } from '../astronomy/bodies';
import { toRenderSpace } from '../coordinates/renderFrame';
import { length } from '../coordinates/vec3';
import { CRAFT_ID, type FocusId } from '../missions/craft';
import type { Simulation } from '../universe/simulation';

/** DOM labels positioned by the render loop without re-rendering React. */
export const labelElements = new Map<FocusId, HTMLElement>();

/** Bodies larger than this on screen need no label. */
const MAX_LABELLED_RADIUS_PX = 90;
const MIN_LABEL_SPACING_PX = 28;
/** Space covered by the row of places, the card above it, the tools and the open side panel. */
const MENU = { rowHeight: 80, cardWidth: 370, cardHeight: 270, sideWidth: 380, titleWidth: 200, titleHeight: 70 };
/** Room for a name to the right of its body. */
const NAME_WIDTH = 70;

interface Projection {
  id: FocusId;
  x: number;
  y: number;
  radiusPx: number;
  distanceKm: number;
  onScreen: boolean;
  clearOfMenus: boolean;
}

/** What covers the view: the start screen's text, only the usual controls, or a panel as well. */
export type Cover = 'start' | 'clear' | 'panel';
const START_TEXT_WIDTH = 0.42;

const point = new Vector3();

export function updateLabels(
  sim: Simulation,
  camera: PerspectiveCamera,
  width: number,
  height: number,
  cover: Cover,
): void {
  const right = cover === 'panel' ? width - MENU.sideWidth : width;
  const pixelsPerRadian = (height / 2 / Math.tan((camera.fov * Math.PI) / 360)) * camera.zoom;
  const ids: readonly FocusId[] = sim.craft ? [...BODY_IDS, CRAFT_ID] : BODY_IDS;
  if (!sim.craft) labelElements.get(CRAFT_ID)?.style.setProperty('visibility', 'hidden');
  const bodies = ids.map((id): Projection => {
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
      clearOfMenus: cover === 'start' ? x > width * START_TEXT_WIDTH : (
        x < right &&
        (y > MENU.titleHeight || x > MENU.titleWidth) &&
        y < height - MENU.rowHeight &&
        (y < height - MENU.cardHeight || (x > MENU.cardWidth && x < width - MENU.cardWidth))
      ),
    };
  });

  // What is in focus, the Sun and the spacecraft win overlaps, then larger discs.
  const rank = (b: Projection): number =>
    b.id === sim.camera.focus ? Infinity : b.id === 'sun' ? Number.MAX_VALUE : b.id === CRAFT_ID ? 1e9 : b.radiusPx;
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
    element.classList.toggle('name-left', body.x > right - NAME_WIDTH);
    element.style.setProperty('--body-radius', `${Math.max(body.radiusPx, 6)}px`);
  }
}
