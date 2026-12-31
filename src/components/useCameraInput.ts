import { useEffect, type RefObject } from 'react';
import { BODY_IDS } from '../engines/astronomy/bodies';
import { turnCamera } from '../engines/universe/simulation';
import { useUiStore } from '../stores/uiStore';

const DRAG_RADIANS_PER_PIXEL = 0.005;
const WHEEL_ZOOM_PER_PIXEL = 0.0016;
const PIXELS_PER_WHEEL_LINE = 16;
const KEY_ROTATE = 0.12;
const KEY_ZOOM = 0.25;
/** A drag shorter than this does not count for the guide. */
const GUIDE_DRAG_PIXELS = 40;

function turn(yaw: number, pitch: number): true {
  turnCamera(yaw, pitch);
  useUiStore.getState().guideDid('turn');
  return true;
}

function zoom(logStep: number): true {
  const ui = useUiStore.getState();
  ui.zoom(logStep);
  ui.guideDid('zoom');
  return true;
}

function handleKey(event: KeyboardEvent): boolean {
  const ui = useUiStore.getState();
  // The start screen has only its own buttons, and flying has its own keys.
  if (ui.screen !== 'explore') return false;
  switch (event.key) {
    case 'ArrowLeft': return turn(-KEY_ROTATE, 0);
    case 'ArrowRight': return turn(KEY_ROTATE, 0);
    case 'ArrowUp': return turn(0, KEY_ROTATE);
    case 'ArrowDown': return turn(0, -KEY_ROTATE);
    case '+':
    case '=': return zoom(-KEY_ZOOM);
    case '-': return zoom(KEY_ZOOM);
    case ',': ui.stepRate(-1); return true;
    case '.': ui.stepRate(1); return true;
    case 'n': ui.returnToNow(); return true;
    case 'm': ui.toggleMap(); return true;
    case 'o': ui.toggleOrbits(); return true;
    case 'p': ui.togglePerformance(); return true;
    case '/': ui.openFinder(); return true;
    case 'Escape': ui.setPanel(null); return true;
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
    let dragged = 0;

    element.addEventListener('pointerdown', (e) => {
      if (e.button === 0) element.setPointerCapture(e.pointerId);
      dragged = 0;
    }, { signal });
    element.addEventListener('pointerup', () => {
      // On release, so the hint does not vanish at the first twitch.
      if (dragged > GUIDE_DRAG_PIXELS) useUiStore.getState().guideDid('turn');
    }, { signal });
    element.addEventListener('pointermove', (e) => {
      if (!element.hasPointerCapture(e.pointerId)) return;
      dragged += Math.abs(e.movementX) + Math.abs(e.movementY);
      turnCamera(
        -e.movementX * DRAG_RADIANS_PER_PIXEL,
        e.movementY * DRAG_RADIANS_PER_PIXEL,
      );
    }, { signal });
    element.addEventListener('wheel', (e) => {
      e.preventDefault();
      const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? PIXELS_PER_WHEEL_LINE : 1;
      if (useUiStore.getState().screen !== 'explore') return;
      zoom(e.deltaY * unit * WHEEL_ZOOM_PER_PIXEL);
    }, { signal, passive: false });
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Typing in a field must not fly the camera.
      if (e.target instanceof HTMLInputElement && e.key !== 'Escape') return;
      if (handleKey(e)) e.preventDefault();
    }, { signal });

    return () => listeners.abort();
  }, [surface]);
}
