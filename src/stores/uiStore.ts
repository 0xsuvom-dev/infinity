import { create } from 'zustand';
import type { BodyId } from '../engines/astronomy/bodies';
import type { AstronomicalEvent } from '../engines/astronomy/events';
import { zoomBy } from '../engines/camera/orbitCamera';
import { loadQuality, storeQuality, type Quality } from '../engines/rendering/quality';
import {
  loadSavedViews,
  MAX_NAME_LENGTH,
  storeSavedViews,
  type SavedView,
} from '../engines/universe/savedViews';
import {
  goTo,
  goToBody,
  goToFacing,
  setMap,
  setTime,
  simulation,
} from '../engines/universe/simulation';
import { encodeView, parseView, type View } from '../engines/universe/viewLink';

export const TIME_RATES = [
  { label: 'Real time', rate: 1 },
  { label: '1 min/s', rate: 60 },
  { label: '1 hour/s', rate: 3600 },
  { label: '1 day/s', rate: 86_400 },
  { label: '10 days/s', rate: 864_000 },
  { label: '100 days/s', rate: 8_640_000 },
] as const;

export type Panel = 'info' | 'events' | 'saved' | 'graphics';

interface UiState {
  focus: BodyId;
  paused: boolean;
  rateIndex: number;
  atTimeLimit: boolean;
  map: boolean;
  showOrbits: boolean;
  showPerformance: boolean;
  contextLost: boolean;
  panel: Panel;
  message: string;
  savedViews: SavedView[];
  quality: Quality;
  focusBody: (id: BodyId) => void;
  zoom: (logStep: number) => void;
  toggleMap: () => void;
  toggleOrbits: () => void;
  togglePause: () => void;
  stepRate: (direction: 1 | -1) => void;
  returnToNow: () => void;
  goToDate: (utcMs: number) => void;
  goToEvent: (event: AstronomicalEvent) => void;
  stopAtTimeLimit: () => void;
  openLink: (fragment: string) => void;
  saveView: (name: string) => void;
  deleteView: (id: string) => void;
  setQuality: (quality: Quality) => void;
  setPanel: (panel: Panel) => void;
  setMessage: (message: string) => void;
  togglePerformance: () => void;
  setContextLost: (lost: boolean) => void;
}

const prefersReducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function currentView(): View {
  const { camera, utcMs, mapGoal } = simulation;
  return {
    body: camera.focus,
    utcMs,
    yaw: camera.goalYaw,
    pitch: camera.goalPitch,
    distanceKm: camera.goalDistanceKm,
    map: mapGoal === 1,
  };
}

export const useUiStore = create<UiState>()((set, get) => ({
  focus: 'earth',
  paused: false,
  rateIndex: 0,
  atTimeLimit: false,
  map: false,
  showOrbits: true,
  showPerformance: false,
  contextLost: false,
  panel: 'info',
  message: '',
  savedViews: loadSavedViews(window.localStorage),
  quality: loadQuality(window.localStorage),

  focusBody: (id) => {
    goToBody(simulation, id, prefersReducedMotion());
    set({ focus: id, panel: 'info' });
  },
  zoom: (logStep) =>
    zoomBy(simulation.camera, logStep, simulation.display.radii[simulation.camera.focus]),
  toggleMap: () => {
    const map = !get().map;
    setMap(simulation, map, get().focus, prefersReducedMotion());
    set({ map, focus: simulation.camera.focus });
  },
  toggleOrbits: () => set((s) => ({ showOrbits: !s.showOrbits })),

  togglePause: () => set((s) => ({ paused: !s.paused })),
  stepRate: (direction) =>
    set((s) => ({
      rateIndex: Math.min(Math.max(s.rateIndex + direction, 0), TIME_RATES.length - 1),
    })),
  returnToNow: () => {
    setTime(simulation, Date.now());
    set({ rateIndex: 0, paused: false, atTimeLimit: false });
  },
  goToDate: (utcMs) => {
    setTime(simulation, utcMs);
    set({ paused: true, atTimeLimit: false });
  },
  goToEvent: (event) => {
    get().goToDate(event.utcMs);
    // Event presets show real geometry, so they always use true scale.
    simulation.mapGoal = 0;
    goToFacing(simulation, event.focus, event.viewFrom, prefersReducedMotion());
    set({ focus: event.focus, map: false, rateIndex: 0 });
  },
  stopAtTimeLimit: () => set({ paused: true, atTimeLimit: true }),

  openLink: (fragment) => {
    const parsed = parseView(fragment);
    if (!parsed) {
      set({ message: 'That view link is not valid, so the current view was kept.' });
      return;
    }
    const { view, sameDataset } = parsed;
    setMap(simulation, view.map, view.body, true);
    get().goToDate(view.utcMs);
    goTo(simulation, { ...view, focus: view.body }, true);
    set({
      focus: view.body,
      map: view.map,
      rateIndex: 0,
      message: sameDataset ? '' : 'This link was made with other position data. The view may differ slightly.',
    });
  },
  saveView: (name) => {
    const trimmed = name.trim().slice(0, MAX_NAME_LENGTH);
    if (!trimmed) return;
    const views = [
      { id: crypto.randomUUID(), name: trimmed, link: encodeView(currentView()) },
      ...get().savedViews,
    ];
    if (storeSavedViews(window.localStorage, views)) set({ savedViews: views, message: '' });
    else set({ message: 'The browser did not allow this view to be saved.' });
  },
  deleteView: (id) => {
    const views = get().savedViews.filter((v) => v.id !== id);
    if (storeSavedViews(window.localStorage, views)) set({ savedViews: views });
  },

  setQuality: (quality) => {
    storeQuality(window.localStorage, quality);
    set({ quality });
  },
  setPanel: (panel) => set({ panel }),
  setMessage: (message) => set({ message }),
  togglePerformance: () => set((s) => ({ showPerformance: !s.showPerformance })),
  setContextLost: (contextLost) => set({ contextLost }),
}));

export const currentRate = (s: UiState): number =>
  s.paused ? 0 : (TIME_RATES[s.rateIndex]?.rate ?? 1);
