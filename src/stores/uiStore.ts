import { create } from 'zustand';
import type { BodyId } from '../engines/astronomy/bodies';
import { travelTo } from '../engines/camera/orbitCamera';
import { simulation } from '../engines/universe/simulation';

export const TIME_RATES = [
  { label: 'Real time', rate: 1 },
  { label: '1 min/s', rate: 60 },
  { label: '1 hour/s', rate: 3600 },
  { label: '1 day/s', rate: 86_400 },
  { label: '10 days/s', rate: 864_000 },
] as const;

interface UiState {
  focus: BodyId;
  paused: boolean;
  rateIndex: number;
  atTimeLimit: boolean;
  showPerformance: boolean;
  contextLost: boolean;
  focusBody: (id: BodyId) => void;
  togglePause: () => void;
  stepRate: (direction: 1 | -1) => void;
  returnToNow: () => void;
  stopAtTimeLimit: () => void;
  togglePerformance: () => void;
  setContextLost: (lost: boolean) => void;
}

const prefersReducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const useUiStore = create<UiState>()((set, get) => ({
  focus: simulation.camera.focus,
  paused: false,
  rateIndex: 0,
  atTimeLimit: false,
  showPerformance: false,
  contextLost: false,
  focusBody: (id) => {
    if (id === get().focus) return;
    travelTo(simulation.camera, id, simulation.positions, prefersReducedMotion());
    set({ focus: id });
  },
  togglePause: () => set((s) => ({ paused: !s.paused })),
  stepRate: (direction) =>
    set((s) => ({
      rateIndex: Math.min(Math.max(s.rateIndex + direction, 0), TIME_RATES.length - 1),
    })),
  returnToNow: () => {
    simulation.utcMs = Date.now();
    set({ rateIndex: 0, paused: false, atTimeLimit: false });
  },
  stopAtTimeLimit: () => set({ paused: true, atTimeLimit: true }),
  togglePerformance: () => set((s) => ({ showPerformance: !s.showPerformance })),
  setContextLost: (contextLost) => set({ contextLost }),
}));

export const currentRate = (s: UiState): number =>
  s.paused ? 0 : (TIME_RATES[s.rateIndex]?.rate ?? 1);
