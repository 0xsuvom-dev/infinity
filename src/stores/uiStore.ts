import { create } from 'zustand';
import { BODIES, isBodyId, type BodyId } from '../engines/astronomy/bodies';
import { CRAFT_ID, type FocusId } from '../engines/missions/craft';
import { TOUR_END_MS, TOUR_START_MS, tourRate, tourShot, type TourShot } from '../engines/missions/tour';
import { loadTrajectory } from '../engines/missions/trajectory';
import { MOMENTS, viewTime, type MissionMoment } from '../engines/missions/voyager2';
import { eventsInYear, type AstronomicalEvent } from '../engines/astronomy/events';
import { distance, length } from '../engines/coordinates/vec3';
import { zoomBy } from '../engines/camera/orbitCamera';
import { starsFor, type Loss, type Stars } from '../engines/flight/flight';
import { missionById, MISSION_IDS, type MissionId } from '../engines/flight/missions';
import {
  buy, isOpen, loadProgress, newlyOpen, paintOpen, recordFlight, recordTrip, storeProgress, totalStars, versionOf, withSaved,
  type Progress,
} from '../engines/flight/progress';
import { loadRun, storeRun } from '../engines/flight/recording';
import { createTrip, launch, starsForFuel, type TripLoss } from '../engines/flight/moonTrip';
import { performanceOf, type PaintId, type UpgradeId } from '../engines/flight/upgrades';
import { loadQuality, storeQuality, type Quality } from '../engines/rendering/quality';
import {
  loadSavedViews,
  MAX_NAME_LENGTH,
  storeSavedViews,
  type SavedView,
} from '../engines/universe/savedViews';
import {
  chaseCraft,
  craftDistance,
  enterHangar,
  endReplay,
  enterMission,
  enterTrip,
  goTo,
  goToBody,
  goToFacing,
  goToTransit,
  setMap,
  setTime,
  simulation,
  startReplay,
  stateOf,
  viewJourney,
} from '../engines/universe/simulation';
import {
  GUIDE_DONE,
  loadGuideStep,
  nextGuideStep,
  storeGuideDone,
  type GuideAction,
} from '../engines/universe/guide';
import { LAST_STOP } from '../engines/universe/journey';
import {
  loadPassport,
  storePassport,
  type Passport,
  type StampId,
} from '../engines/universe/passport';
import { encodeView, parseView, type View } from '../engines/universe/viewLink';

export const TIME_RATES = [
  { label: 'Normal speed', rate: 1 },
  { label: '1 minute every second', rate: 60 },
  { label: '1 hour every second', rate: 3600 },
  { label: '1 day every second', rate: 86_400 },
  { label: '10 days every second', rate: 864_000 },
  { label: '100 days every second', rate: 8_640_000 },
] as const;

export type Panel = 'menu' | 'passport' | 'info' | 'events' | 'missions' | 'saved' | 'graphics';

export type MissionView = 'craft' | 'planet' | 'journey';

export interface FlightState {
  readonly id: MissionId;
  readonly hard: boolean;
  readonly stage: 'briefing' | 'flying' | 'paused' | 'won' | 'lost';
  readonly loss?: Loss;
  readonly seconds?: number;
  readonly stars?: Stars;
  /** Best time before this flight. */
  readonly previous?: number;
  readonly points?: number;
  /** What this flight opened, in words. */
  readonly opened?: readonly string[];
  /** The finished flight is being shown again. */
  readonly watching?: boolean;
}

/** A trip to the Moon. */
export interface TripState {
  readonly stage: 'plan' | 'flying' | 'won' | 'lost';
  readonly loss?: TripLoss;
  readonly stars?: Stars;
  readonly points?: number;
  readonly opened?: readonly string[];
}

interface UiState {
  /** On `flight` without a `flight`, the player picks a mission. */
  screen: 'start' | 'explore' | 'flight';
  flight: FlightState | null;
  /** Only without a `flight`. */
  trip: TripState | null;
  /** Opens the trip, or goes back to its plan. */
  planTrip: () => void;
  launchTrip: () => void;
  endTrip: () => void;
  /** The ship and its upgrades are on screen. Only without a `flight`. */
  hangar: boolean;
  progress: Progress;
  progressSaved: boolean;
  muted: boolean;
  /** Opens the list, or the first mission for a new player. */
  playMissions: () => void;
  chooseMission: () => void;
  openMission: (id: MissionId, hard?: boolean) => void;
  openHangar: () => void;
  buyUpgrade: (id: UpgradeId) => void;
  setPaint: (id: PaintId) => void;
  /** Starts the attempt that the briefing prepared, or a fresh one. */
  fly: () => void;
  pauseFlight: (paused: boolean) => void;
  endFlight: () => void;
  watchFlight: (watching: boolean) => void;
  leaveFlight: () => void;
  /** Race against the best earlier flight. */
  ghost: boolean;
  toggleGhost: () => void;
  toggleMuted: () => void;
  /** Following the real clock. The time controls show only when this is false. */
  live: boolean;
  /** Index of the current hint. */
  guideStep: number;
  /** The menu was opened to type a name. */
  finding: boolean;
  passport: Passport;
  /** Stamps in the notice on screen, oldest first. */
  newStamps: readonly StampId[];
  passportSaved: boolean;
  award: (ids: readonly StampId[]) => void;
  dismissStamps: () => void;
  /** Takes the player to where a stamp can be earned. */
  goToStamp: (id: StampId) => Promise<void>;
  explore: () => void;
  showStart: () => void;
  openTime: () => void;
  openFinder: () => void;
  startGuide: () => void;
  endGuide: () => void;
  guideDid: (action: GuideAction) => void;
  focus: FocusId;
  paused: boolean;
  rateIndex: number;
  atTimeLimit: boolean;
  map: boolean;
  /** Draw paths up close too, not only on the map and from far away. */
  showOrbits: boolean;
  showPerformance: boolean;
  contextLost: boolean;
  /** What the side panel shows. Null keeps the view clear. */
  panel: Panel | null;
  message: string;
  savedViews: SavedView[];
  quality: Quality;
  /** Sunspot and flare records load after the first view. */
  solarStatus: 'loading' | 'ready' | 'failed';
  mission: 'none' | 'loading' | 'ready' | 'failed';
  /** The shot on screen while the tour plays. */
  tour: TourShot | null;
  focusBody: (id: FocusId) => void;
  zoom: (logStep: number) => void;
  toggleMap: () => void;
  toggleOrbits: () => void;
  togglePause: () => void;
  stepRate: (direction: 1 | -1) => void;
  returnToNow: () => void;
  goToDate: (utcMs: number) => void;
  goToEvent: (event: AstronomicalEvent) => void;
  goToFlare: (direction: 1 | -1) => void;
  loadMission: () => Promise<boolean>;
  viewMission: (view: MissionView) => void;
  goToMoment: (moment: MissionMoment) => void;
  playTour: () => Promise<void>;
  followTour: () => void;
  stopTour: () => void;
  setSolarStatus: (status: UiState['solarStatus']) => void;
  stopAtTimeLimit: () => void;
  openLink: (fragment: string) => void;
  saveView: (name: string) => void;
  deleteView: (id: string) => void;
  setQuality: (quality: Quality) => void;
  setPanel: (panel: Panel | null) => void;
  setMessage: (message: string) => void;
  togglePerformance: () => void;
  setContextLost: (lost: boolean) => void;
}

export const prefersReducedMotion = (): boolean =>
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
    magnification: camera.goalMagnification,
  };
}

const MUTED_KEY = 'infinity.muted';
const GHOST_KEY = 'infinity.ghost';
function loadSwitch(key: string, usual: boolean): boolean {
  try {
    const saved = window.localStorage.getItem(key);
    return saved === null ? usual : saved === 'yes';
  } catch {
    return usual;
  }
}
function storeSwitch(key: string, on: boolean): void {
  try {
    window.localStorage.setItem(key, on ? 'yes' : 'no');
  } catch {
    // The choice still applies to this visit.
  }
}

export const useUiStore = create<UiState>()((set, get) => ({
  // A shared link goes straight to its view.
  screen: window.location.hash.length > 1 ? 'explore' : 'start',
  flight: null,
  trip: null,
  planTrip: () => {
    enterTrip(simulation, createTrip(simulation.ephemeris, simulation.trip?.plan), prefersReducedMotion());
    set({
      screen: 'flight', flight: null, hangar: false, trip: { stage: 'plan' }, focus: 'earth',
      panel: null, map: false, tour: null, message: '', live: false, atTimeLimit: false,
    });
  },
  launchTrip: () => {
    if (!simulation.trip || get().trip?.stage !== 'plan') return;
    launch(simulation.trip);
    set({ trip: { stage: 'flying' } });
  },
  endTrip: () => {
    const { trip } = simulation;
    if (!trip || (trip.phase !== 'won' && trip.phase !== 'lost')) return;
    const before = withSaved(window.localStorage, get().progress);
    const { progress, points } = recordTrip(before, trip);
    set({
      trip: {
        stage: trip.phase, points, opened: newlyOpen(before, progress),
        ...(trip.loss && { loss: trip.loss }), ...(trip.phase === 'won' && { stars: starsForFuel(trip.fuel) }),
      },
      progress,
      progressSaved: storeProgress(window.localStorage, progress),
    });
  },
  hangar: false,
  progress: loadProgress(window.localStorage),
  progressSaved: true,
  muted: loadSwitch(MUTED_KEY, false),
  playMissions: () => {
    const [first] = MISSION_IDS;
    if (totalStars(get().progress) === 0) get().openMission(first);
    else get().chooseMission();
  },
  chooseMission: () => {
    const focus = get().flight ? missionById(get().flight?.id ?? 'first-flight').body : get().focus;
    simulation.pilot = undefined;
    simulation.trip = undefined;
    get().returnToNow();
    simulation.mapGoal = 0;
    const place = focus === CRAFT_ID ? 'earth' : focus;
    goToBody(simulation, place, prefersReducedMotion());
    set({ screen: 'flight', flight: null, trip: null, hangar: false, panel: null, map: false, focus: place });
  },
  openHangar: () => {
    const mission = missionById('first-flight');
    enterHangar(simulation, mission, performanceOf(get().progress.levels));
    set({
      screen: 'flight', flight: null, trip: null, hangar: true, focus: mission.body,
      panel: null, map: false, tour: null, message: '', live: false, atTimeLimit: false,
    });
  },
  buyUpgrade: (id) => {
    const progress = buy(withSaved(window.localStorage, get().progress), id);
    set({ progress, progressSaved: storeProgress(window.localStorage, progress) });
  },
  setPaint: (paint) => {
    const mine = withSaved(window.localStorage, get().progress);
    if (!paintOpen(mine, paint)) return;
    const progress = { ...mine, paint };
    set({ progress, progressSaved: storeProgress(window.localStorage, progress) });
  },
  openMission: (id, hard = false) => {
    if (!isOpen(get().progress, id, hard)) return;
    const mission = versionOf(id, hard);
    enterMission(simulation, mission, performanceOf(get().progress.levels));
    set({
      screen: 'flight', flight: { id, hard, stage: 'briefing' }, trip: null, hangar: false, focus: mission.body,
      panel: null, map: false, tour: null, message: '', live: false, atTimeLimit: false,
    });
  },
  fly: () => {
    const { flight } = get();
    if (!flight) return;
    const pilot =
      flight.stage === 'briefing' && simulation.pilot
        ? simulation.pilot
        : enterMission(
            simulation, versionOf(flight.id, flight.hard), performanceOf(get().progress.levels),
          );
    pilot.running = true;
    pilot.ghost = get().ghost ? loadRun(window.localStorage, flight.id, flight.hard) : undefined;
    set({ flight: { id: flight.id, hard: flight.hard, stage: 'flying' } });
  },
  pauseFlight: (paused) => {
    const { flight } = get();
    if (!simulation.pilot || flight?.stage !== (paused ? 'flying' : 'paused')) return;
    simulation.pilot.running = !paused;
    set({ flight: { ...flight, stage: paused ? 'paused' : 'flying' } });
  },
  endFlight: () => {
    const { flight } = get();
    const result = simulation.pilot?.flight;
    if (!flight || !result) return;
    const { id, hard } = flight;
    const { samples } = simulation.pilot ?? { samples: [] };
    if (result.phase === 'won') storeRun(window.localStorage, id, hard, { samples, gateTimes: result.gateTimes });
    const before = withSaved(window.localStorage, get().progress);
    const { progress, points } = recordFlight(before, id, hard, result);
    const previous = before[hard ? 'hard' : 'best'][id];
    const opened = newlyOpen(before, progress);
    set({
      flight:
        result.phase === 'lost'
          ? { id, hard, stage: 'lost', points, ...(result.loss && { loss: result.loss }) }
          : {
              id, hard, stage: 'won', points, opened, seconds: result.elapsed,
              stars: starsFor(result.spec, result.elapsed), ...(previous !== undefined && { previous }),
            },
      progress,
      // If the browser refuses, progress lasts until the page closes; the result says so.
      progressSaved: storeProgress(window.localStorage, progress),
    });
  },
  watchFlight: (watching) => {
    const { flight } = get();
    if (flight?.stage !== 'won' && flight?.stage !== 'lost') return;
    if (watching) startReplay(simulation);
    else endReplay(simulation);
    set({ flight: { ...flight, watching } });
  },
  ghost: loadSwitch(GHOST_KEY, true),
  toggleGhost: () => {
    const ghost = !get().ghost;
    storeSwitch(GHOST_KEY, ghost);
    set({ ghost });
  },
  leaveFlight: () => {
    get().chooseMission();
    set({ screen: 'explore' });
  },
  toggleMuted: () => {
    const muted = !get().muted;
    storeSwitch(MUTED_KEY, muted);
    set({ muted });
  },
  live: true,
  guideStep: loadGuideStep(window.localStorage),
  finding: false,
  passport: loadPassport(window.localStorage),
  newStamps: [],
  award: (ids) => {
    const earned = ids.filter((id) => !get().passport[id]);
    if (earned.length === 0) return;
    const visa = { seenMs: Date.now(), simulatedMs: simulation.utcMs };
    const passport = { ...get().passport, ...Object.fromEntries(earned.map((id) => [id, visa])) };
    // If the browser refuses, the stamps last until the page closes; the panel says so.
    set((s) => ({
      passport,
      passportSaved: storePassport(window.localStorage, passport),
      newStamps: [...s.newStamps, ...earned],
    }));
  },
  dismissStamps: () => set({ newStamps: [] }),
  goToStamp: async (id) => {
    const { goToMoment, loadMission, viewMission, goToDate } = get();
    // A clear view, so the player sees what earns the stamp.
    const leave = () => set({ panel: null });
    if (id === 'tour' || id === CRAFT_ID || id.startsWith('flyby-')) {
      if (!(await loadMission())) {
        set({ message: 'The Voyager 2 path could not be loaded. Try again later.' });
        return;
      }
      if (id === 'tour') return get().playTour();
      if (id === CRAFT_ID) {
        if (!simulation.craft) goToDate(Date.now());
        viewMission('craft');
      } else {
        const moment = MOMENTS.find((m) => `flyby-${m.planet}` === id);
        if (moment) goToMoment(moment);
      }
      return leave();
    }
    if (id === 'whole-system') {
      if (!get().map) get().toggleMap();
      return leave();
    }
    if (id === 'flare') {
      get().goToFlare(-1);
      return leave();
    }
    if (id === 'solar-eclipse' || id === 'lunar-eclipse' || id === 'transit') {
      const event = findEvent(id);
      if (event) get().goToEvent(event);
      return leave();
    }
    if (isBodyId(id)) {
      if (get().map) get().toggleMap();
      get().focusBody(id);
      leave();
    }
  },
  passportSaved: true,
  explore: () => {
    const { journey } = simulation;
    // The last text offers Saturn, even if the camera has not quite arrived.
    const focus = journey.progress > LAST_STOP - 0.5 ? 'saturn' : 'earth';
    if (journey.start) goToBody(simulation, focus, prefersReducedMotion());
    set({ screen: 'explore', focus });
  },
  showStart: () => {
    simulation.pilot = undefined;
    simulation.trip = undefined;
    get().returnToNow();
    if (get().map) get().toggleMap();
    goToBody(simulation, 'earth', prefersReducedMotion());
    set({ screen: 'start', focus: 'earth', panel: null, message: '' });
  },
  openTime: () => set({ live: false, panel: null }),
  openFinder: () => set({ panel: 'menu', finding: true }),
  startGuide: () => set({ guideStep: 0, panel: null }),
  endGuide: () => {
    storeGuideDone(window.localStorage);
    set({ guideStep: GUIDE_DONE });
  },
  guideDid: (action) => {
    const { guideStep, screen, tour } = get();
    if (screen === 'explore' && !tour) set({ guideStep: nextGuideStep(guideStep, action) });
  },

  focus: 'earth',
  paused: false,
  rateIndex: 0,
  atTimeLimit: false,
  map: false,
  showOrbits: false,
  showPerformance: false,
  contextLost: false,
  panel: null,
  message: '',
  savedViews: loadSavedViews(window.localStorage),
  quality: loadQuality(window.localStorage),
  solarStatus: 'loading',
  mission: 'none',
  tour: null,

  focusBody: (id) => {
    if (id === CRAFT_ID && !simulation.craft) return;
    goToBody(simulation, id, prefersReducedMotion());
    // Open facts follow the player to the next place. Other panels get out of the way.
    set((s) => ({ focus: id, panel: s.panel === 'info' ? 'info' : null, tour: null, message: '' }));
    get().guideDid('pick');
  },
  zoom: (logStep) =>
    zoomBy(simulation.camera, logStep, simulation.display.radii[simulation.camera.focus]),
  toggleMap: () => {
    const map = !get().map;
    setMap(simulation, map, get().focus, prefersReducedMotion());
    set({ map, focus: simulation.camera.focus, tour: null });
  },
  toggleOrbits: () => set((s) => ({ showOrbits: !s.showOrbits })),

  togglePause: () => set((s) => ({ paused: !s.paused, live: false })),
  stepRate: (direction) =>
    set((s) => ({
      tour: null,
      live: false,
      rateIndex: Math.min(Math.max(s.rateIndex + direction, 0), TIME_RATES.length - 1),
    })),
  returnToNow: () => {
    setTime(simulation, Date.now());
    set({ message: '', rateIndex: 0, paused: false, atTimeLimit: false, tour: null, live: true });
    leaveMissingCraft();
  },
  goToDate: (utcMs) => {
    setTime(simulation, utcMs);
    set({ paused: true, atTimeLimit: false, tour: null, message: '', live: false });
    leaveMissingCraft();
  },
  goToEvent: (event) => {
    get().goToDate(event.utcMs);
    // Event presets show real geometry, so they always use true scale.
    simulation.mapGoal = 0;
    if (event.kind === 'transit' && isBodyId(event.focus)) {
      goToTransit(simulation, event.focus, prefersReducedMotion());
      set({ message: `Through a telescope: the dark dot on the Sun is ${BODIES[event.focus].name}.` });
    } else {
      goToFacing(simulation, event.focus, event.viewFrom, prefersReducedMotion());
    }
    set({ focus: event.focus, map: false, rateIndex: 0 });
  },
  loadMission: async () => {
    if (simulation.trajectory) return true;
    set({ mission: 'loading' });
    try {
      simulation.trajectory = await loadTrajectory(CRAFT_ID, import.meta.env.BASE_URL);
      setTime(simulation, simulation.utcMs);
      set({ mission: 'ready' });
      return true;
    } catch (error) {
      console.error(error);
      set({ mission: 'failed' });
      return false;
    }
  },
  viewMission: (view) => {
    if (!simulation.craft) return;
    simulation.mapGoal = 0;
    const instant = prefersReducedMotion();
    if (view === 'journey') viewJourney(simulation, craftDistance(simulation), instant);
    else if (view === 'planet') chaseCraft(simulation, nearestPlanet(), instant);
    else goToBody(simulation, CRAFT_ID, instant);
    set({ focus: simulation.camera.focus, map: false, tour: null });
  },
  goToMoment: (moment) => {
    get().goToDate(viewTime(moment));
    get().viewMission(moment.planet ? 'planet' : 'journey');
    set({ rateIndex: 0 });
  },
  playTour: async () => {
    if (!(await get().loadMission())) return;
    setTime(simulation, TOUR_START_MS);
    simulation.mapGoal = 0;
    set({
      screen: 'explore', panel: null, live: false,
      map: false, paused: false, atTimeLimit: false, rateIndex: 0, tour: null, message: '',
    });
    showShot(tourShot(TOUR_START_MS));
  },
  followTour: () => {
    const { tour } = get();
    if (!tour) return;
    if (simulation.utcMs >= TOUR_END_MS) {
      get().award(['tour']);
      set({ tour: null, paused: true, message: 'That was the tour. Voyager 2 is still flying today.' });
      return;
    }
    const shot = tourShot(simulation.utcMs);
    if (shot.caption !== tour.caption) showShot(shot);
  },
  stopTour: () => set({ tour: null, paused: true, rateIndex: 0 }),
  goToFlare: (direction) => {
    const flare = simulation.solar?.strongFlare(simulation.utcMs, direction);
    if (!flare) {
      set({ message: `There is no ${direction === 1 ? 'later' : 'earlier'} X flare in the record.` });
      return;
    }
    setTime(simulation, flare.startMs);
    simulation.mapGoal = 0;
    goToFacing(simulation, 'sun', 'earth', prefersReducedMotion());
    // One minute a second plays a typical flare in under a minute.
    set({
      focus: 'sun', map: false, paused: false, rateIndex: 1, atTimeLimit: false, message: '', tour: null,
      live: false,
    });
  },
  setSolarStatus: (solarStatus) => set({ solarStatus }),
  stopAtTimeLimit: () => set({ paused: true, atTimeLimit: true, tour: null, live: false }),

  openLink: (fragment) => {
    simulation.pilot = undefined;
    set({ screen: 'explore', flight: null });
    const parsed = parseView(fragment);
    if (!parsed) {
      set({ message: 'That view link is not valid, so the current view was kept.' });
      return;
    }
    if (parsed.view.body === CRAFT_ID && !simulation.trajectory) {
      void get().loadMission().then((loaded) => {
        if (loaded) get().openLink(fragment);
        else set({ message: 'The Voyager 2 path could not be loaded, so the current view was kept.' });
      });
      return;
    }
    const { view, sameDataset } = parsed;
    get().goToDate(view.utcMs);
    if (view.body === CRAFT_ID && !simulation.craft) {
      set({ message: BEFORE_LAUNCH });
      return;
    }
    setMap(simulation, view.map, view.body, true);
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
  setPanel: (panel) => set({ panel, finding: false }),
  setMessage: (message) => set({ message }),
  togglePerformance: () => set((s) => ({ showPerformance: !s.showPerformance })),
  setContextLost: (contextLost) => set({ contextLost }),
}));

export const currentRate = (s: UiState): number =>
  s.paused ? 0 : s.tour ? tourRate(simulation.utcMs) : (TIME_RATES[s.rateIndex]?.rate ?? 1);

const BEFORE_LAUNCH = 'Voyager 2 was launched on 20 August 1977, so it is not shown on this date.';

/** The next good example, or the last one before now near the end of the supported range. */
function findEvent(kind: 'solar-eclipse' | 'lunar-eclipse' | 'transit'): AstronomicalEvent | undefined {
  const year = new Date(simulation.utcMs).getUTCFullYear();
  // Transits of Mercury are up to 13 years apart.
  const years = Array.from({ length: 30 }, (_, i) => (i < 15 ? year + i : year - (i - 14)));
  for (const y of years) {
    if (y < 1950 || y > 2049) continue;
    const event = eventsInYear(simulation.ephemeris, y).find(
      (e) =>
        e.kind === kind &&
        (y !== year || e.utcMs > simulation.utcMs) &&
        (kind === 'transit' || e.title.startsWith('Total')),
    );
    if (event) return event;
  }
  return undefined;
}

/** The spacecraft may not exist on a newly chosen date. */
function leaveMissingCraft(): void {
  if (simulation.camera.focus !== CRAFT_ID || simulation.craft) return;
  goToBody(simulation, 'earth', prefersReducedMotion());
  useUiStore.setState({ focus: 'earth', message: BEFORE_LAUNCH });
}

/** The planet of the encounter in progress, otherwise whichever is nearest. */
function nearestPlanet(): BodyId {
  const craft = stateOf(simulation, CRAFT_ID).position;
  const planets = MOMENTS.flatMap((moment) => moment.planet ?? []);
  const gap = (id: BodyId) => distance(simulation.states[id].position, craft);
  return planets.reduce((best, id) => (gap(id) < gap(best) ? id : best));
}

function showShot(shot: TourShot): void {
  const instant = prefersReducedMotion();
  if (shot.view === 'planet') chaseCraft(simulation, shot.planet, instant);
  else {
    const reach = Math.max(craftDistance(simulation), length(simulation.states[shot.planet].position));
    viewJourney(simulation, reach, instant);
  }
  useUiStore.setState({ tour: shot, focus: simulation.camera.focus });
}
