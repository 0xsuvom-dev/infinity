import { useEffect, type RefObject } from 'react';
import { BODY_IDS } from '../engines/astronomy/bodies';
import { rotateBy, zoomBy } from '../engines/camera/orbitCamera';
import { simulation } from '../engines/universe/simulation';
import { useUiStore } from '../stores/uiStore';

const DRAG_RADIANS_PER_PIXEL = 0.005;
const WHEEL_ZOOM_PER_PIXEL = 0.0016;
const PIXELS_PER_WHEEL_LINE = 16;
const KEY_ROTATE = 0.12;
const KEY_ZOOM = 0.25;

function handleKey(event: KeyboardEvent): boolean {
  const ui = useUiStore.getState();
  const { camera } = simulation;
  switch (event.key) {
    case 'ArrowLeft': rotateBy(camera, -KEY_ROTATE, 0); return true;
    case 'ArrowRight': rotateBy(camera, KEY_ROTATE, 0); return true;
    case 'ArrowUp': rotateBy(camera, 0, KEY_ROTATE); return true;
    case 'ArrowDown': rotateBy(camera, 0, -KEY_ROTATE); return true;
    case '+':
    case '=': zoomBy(camera, -KEY_ZOOM); return true;
    case '-': zoomBy(camera, KEY_ZOOM); return true;
    case ',': ui.stepRate(-1); return true;
    case '.': ui.stepRate(1); return true;
    case 'n': ui.returnToNow(); return true;
    case 'p': ui.togglePerformance(); return true;
    case ' ':
      // Space must still activate a focused button.
      if (event.target instanceof HTMLButtonElement) return false;
      ui.togglePause();
      return true;
    default: {
      const id = BODY_IDS[Number(event.key) - 1];
      if (id) ui.focusBody(id);
      return id !== undefined;
    }
  }
}

/** Mouse, trackpad and keyboard input. Mappings are listed in docs/CONTROLS.md. */
export function useCameraInput(surface: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const listeners = new AbortController();
    const { signal } = listeners;

    element.addEventListener('pointerdown', (e) => {
      if (e.button === 0) element.setPointerCapture(e.pointerId);
    }, { signal });
    element.addEventListener('pointermove', (e) => {
      if (!element.hasPointerCapture(e.pointerId)) return;
      rotateBy(
        simulation.camera,
        -e.movementX * DRAG_RADIANS_PER_PIXEL,
        e.movementY * DRAG_RADIANS_PER_PIXEL,
      );
    }, { signal });
    element.addEventListener('wheel', (e) => {
      e.preventDefault();
      const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? PIXELS_PER_WHEEL_LINE : 1;
      zoomBy(simulation.camera, e.deltaY * unit * WHEEL_ZOOM_PER_PIXEL);
    }, { signal, passive: false });
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (handleKey(e)) e.preventDefault();
    }, { signal });

    return () => listeners.abort();
  }, [surface]);
}
