import { useEffect, type RefObject } from 'react';
import { BODY_IDS } from '../engines/astronomy/bodies';
import { rotateBy } from '../engines/camera/orbitCamera';
import { simulation } from '../engines/universe/simulation';
import { useUiStore } from '../stores/uiStore';

const DRAG_RADIANS_PER_PIXEL = 0.005;
const WHEEL_ZOOM_PER_PIXEL = 0.0016;
const PIXELS_PER_WHEEL_LINE = 16;
const KEY_ROTATE = 0.12;
const KEY_ZOOM = 0.25;

export const FINDER_ID = 'finder';

function handleKey(event: KeyboardEvent): boolean {
  const ui = useUiStore.getState();
  const { camera } = simulation;
  switch (event.key) {
    case 'ArrowLeft': rotateBy(camera, -KEY_ROTATE, 0); return true;
    case 'ArrowRight': rotateBy(camera, KEY_ROTATE, 0); return true;
    case 'ArrowUp': rotateBy(camera, 0, KEY_ROTATE); return true;
    case 'ArrowDown': rotateBy(camera, 0, -KEY_ROTATE); return true;
    case '+':
    case '=': ui.zoom(-KEY_ZOOM); return true;
    case '-': ui.zoom(KEY_ZOOM); return true;
    case ',': ui.stepRate(-1); return true;
    case '.': ui.stepRate(1); return true;
    case 'n': ui.returnToNow(); return true;
    case 'm': ui.toggleMap(); return true;
    case 'o': ui.toggleOrbits(); return true;
    case 'p': ui.togglePerformance(); return true;
    case '/': document.getElementById(FINDER_ID)?.focus(); return true;
    case ' ':
      // Space must still activate a focused button.
      if (event.target instanceof HTMLButtonElement) return false;
      ui.togglePause();
      return true;
    default: {
      if (!/^\d$/.test(event.key)) return false;
      // Keys 1 to 9, then 0 for the tenth body.
      const id = BODY_IDS[(Number(event.key) + 9) % 10];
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
      useUiStore.getState().zoom(e.deltaY * unit * WHEEL_ZOOM_PER_PIXEL);
    }, { signal, passive: false });
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Typing in a field must not fly the camera.
      if (e.target instanceof HTMLInputElement) return;
      if (handleKey(e)) e.preventDefault();
    }, { signal });

    return () => listeners.abort();
  }, [surface]);
}
