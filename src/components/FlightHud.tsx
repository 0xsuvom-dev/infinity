import { useEffect, useRef, type PointerEvent } from 'react';
import { createFlightSound, type FlightSound } from '../engines/audio/flightSound';
import { BODIES } from '../engines/astronomy/bodies';
import { length } from '../engines/coordinates/vec3';
import { heightRatio, hidesEarth, NO_CONTROLS, type Flight } from '../engines/flight/flight';
import { versionOf } from '../engines/flight/progress';
import type { Pilot } from '../engines/flight/pilot';
import { simulation } from '../engines/universe/simulation';
import { useUiStore } from '../stores/uiStore';
import { formatDistance } from '../utilities/format';
import { FlightCard } from './FlightCard';
import { Hangar } from './Hangar';
import { MissionPicker } from './MissionPicker';
import { MoonTrip } from './MoonTrip';

const KEYS: Readonly<Record<string, 'left' | 'right' | 'up' | 'down' | 'boost' | 'brake'>> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down', Space: 'boost', ShiftLeft: 'brake', ShiftRight: 'brake',
};
/** A drag this long steers fully. */
const STICK_PIXELS = 90;
const LOW_RATIO = 0.07;
const LAST_SECONDS = 10;
const ALARM_SECONDS = 0.5;
const PRAISE_MS = 1100;
const SPLIT_MS = 1800;
/** How long a replay stays on its end. */
const REPLAY_END_SECONDS = { won: 1.2, lost: 2.2 };

function warning(flight: Flight, pilot: Pilot): string {
  const { spec } = flight;
  const left = spec.limit - flight.elapsed;
  if (heightRatio(spec.body, flight.position, flight.pole) < LOW_RATIO) return 'Too low! Pull up';
  if (spec.radiation && flight.shield < 0.35) return 'Shield failing! Climb';
  if (left < LAST_SECONDS) return spec.storm ? `Storm hits in ${Math.ceil(left)}` : `${Math.ceil(left)} seconds left`;
  if (spec.body === 'moon' && hidesEarth(spec.body, flight.position, pilot.states)) return 'No contact with Earth';
  return '';
}

/** Everything on screen while a mission is flown. It updates outside React, once per frame. */
function Instruments({ sound }: { sound: { readonly current: FlightSound | undefined } }) {
  const root = useRef<HTMLDivElement>(null);
  const keys = useRef(new Set<string>());
  const stick = useRef<{ id: number; x: number; y: number; dx: number; dy: number } | undefined>(undefined);
  const touchBoost = useRef(false);
  const id = useUiStore((s) => s.flight?.id ?? 'first-flight');
  const stage = useUiStore((s) => (s.flight?.watching ? 'replay' : s.flight?.stage));
  const hard = useUiStore((s) => s.flight?.hard ?? false);
  const armour = useUiStore((s) => s.progress.levels.armour);
  const mission = versionOf(id, hard);

  useEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;
    const held = keys.current;
    /** Keys pressed while flying must not press a button that appears afterwards. */
    const swallow = new Set<string>();
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const ui = useUiStore.getState();
      const flying = ui.flight?.stage === 'flying';
      if (KEYS[e.code] && (flying || swallow.has(e.code))) {
        e.preventDefault();
        if (flying) {
          held.add(e.code);
          swallow.add(e.code);
        }
      } else if (e.repeat) return;
      else if (e.code === 'Escape' && ui.flight?.watching) ui.watchFlight(false);
      else if (e.code === 'Escape' || e.code === 'KeyP') ui.pauseFlight(flying);
      else if (e.code === 'KeyR' && ui.flight?.stage !== 'briefing') ui.fly();
      else if (e.code === 'KeyM') ui.toggleMuted();
    }, { signal });
    window.addEventListener('keyup', (e) => {
      if (swallow.delete(e.code)) e.preventDefault();
      held.delete(e.code);
    }, { signal });
    const stop = () => {
      held.clear();
      swallow.clear();
      useUiStore.getState().pauseFlight(true);
    };
    window.addEventListener('blur', stop, { signal });
    document.addEventListener('visibilitychange', () => document.hidden && stop(), { signal });
    return () => listeners.abort();
  }, []);

  useEffect(() => {
    let frame = 0;
    let lastAlarm = 0;
    let praiseUntil = 0;
    let praise = '';
    let splitUntil = 0;
    const find = (name: string) => root.current?.querySelector<HTMLElement>(`[data-part='${name}']`);
    const write = (name: string, text: string) => {
      const element = find(name);
      if (element && element.textContent !== text) element.textContent = text;
    };
    const fill = (name: string, level: number) => {
      const element = find(name);
      if (!element) return;
      element.style.scale = `${Math.max(level, 0)} 1`;
      element.dataset['low'] = String(level < 0.35);
    };
    const update = (now: number) => {
      frame = requestAnimationFrame(update);
      const { pilot } = simulation;
      if (!pilot || !root.current) return;
      const { flight, controls, marker } = pilot;
      const { spec } = flight;
      const pressed = new Set([...keys.current].map((code) => KEYS[code]));
      const drag = stick.current;
      const limit = (v: number) => Math.min(Math.max(v, -1), 1);
      Object.assign(controls, NO_CONTROLS, {
        yaw: limit(Number(pressed.has('right')) - Number(pressed.has('left')) + (drag ? drag.dx / STICK_PIXELS : 0)),
        pitch: limit(Number(pressed.has('up')) - Number(pressed.has('down')) - (drag ? drag.dy / STICK_PIXELS : 0)),
        boost: pressed.has('boost') || touchBoost.current,
        brake: pressed.has('brake'),
      });

      const flying = flight.phase === 'flying' && pilot.running;
      for (const event of flight.events.splice(0)) {
        // The first count belongs to the start, not to the briefing.
        if (!pilot.running && !pilot.replay) {
          flight.events.push(event);
          break;
        }
        sound.current?.play(event);
        if (event === 'gate') {
          root.current.querySelector('.gates')?.animate([{ scale: 1.5 }, { scale: 1 }], 350);
        }
        const gate = flight.nextGate - 1;
        const [mine, theirs] = [(pilot.replay?.recording ?? flight).gateTimes[gate], pilot.ghost?.gateTimes[gate]];
        if (event === 'gate' && mine !== undefined && theirs !== undefined) {
          const gap = mine - theirs;
          const split = find('split');
          write('split', `${Math.abs(gap).toFixed(1)} s ${gap <= 0 ? 'ahead' : 'behind'}`);
          if (split) split.dataset['ahead'] = String(gap <= 0);
          splitUntil = now + SPLIT_MS;
        }
        // A hit matters more than a near miss at the same moment.
        if (event === 'hit' || (event === 'near' && !(now < praiseUntil && praise.startsWith('Hit')))) {
          praise = event === 'near' ? 'Close one! Boost up' : 'Hit! The armour held';
          praiseUntil = now + PRAISE_MS;
        }
        if (!pilot.replay && (event === 'won' || event === 'lost')) useUiStore.getState().endFlight();
      }
      if (now > splitUntil || flight.phase !== 'flying') write('split', '');
      if (pilot.replay && (flight.phase === 'won' || flight.phase === 'lost') && pilot.ended > REPLAY_END_SECONDS[flight.phase]) {
        useUiStore.getState().watchFlight(false);
      }
      sound.current?.engine(!(flying || (pilot.replay && flight.phase === 'flying')) ? 0 : flight.boosting ? 1 : controls.brake ? 0.2 : 0.45);

      const text = flying ? warning(flight, pilot) : '';
      write('praise', flying && !text && now < praiseUntil ? praise : '');
      write('warning', text);
      if (text && text !== 'No contact with Earth' && now - lastAlarm > ALARM_SECONDS * 1000) {
        lastAlarm = now;
        sound.current?.play('alarm');
      }
      write('count', flight.phase === 'countdown' && pilot.running ? String(Math.ceil(flight.countdown)) : flying && flight.elapsed < 0.8 ? 'Go!' : '');
      write('time', (spec.storm ? Math.max(spec.limit - flight.elapsed, 0) : flight.elapsed).toFixed(1));
      write('gates', `${flight.nextGate} / ${flight.gates.length}`);
      write('speed', `${length(flight.velocity).toFixed(1)} km/s`);
      write('height', formatDistance(Math.max(heightRatio(spec.body, flight.position, flight.pole), 0) * BODIES[spec.body].radiusKm));
      fill('boost', flight.energy);
      fill('shield', flight.shield);
      write('armour', '■'.repeat(flight.armour) + '□'.repeat(flight.ship.hits - flight.armour));

      // A ring sits on the next gate. At the edge of the screen it becomes an arrow.
      const pointer = find('pointer');
      if (pointer) {
        const size = Math.max(Math.abs(marker.x) / 0.86, Math.abs(marker.y) / 0.78);
        const outside = !marker.ahead || size > 1;
        const shrink = outside ? 1 / Math.max(size, 1e-6) : 1;
        const [px, py] = [marker.x * shrink, marker.y * shrink];
        pointer.style.left = `${50 + px * 50}%`;
        pointer.style.top = `${50 - py * 50}%`;
        pointer.dataset['outside'] = String(outside);
        pointer.dataset['x'] = marker.x.toFixed(3);
        pointer.dataset['y'] = marker.y.toFixed(3);
        pointer.dataset['ahead'] = String(marker.ahead);
        pointer.style.setProperty('--turn', `${Math.atan2(px, py)}rad`);
        pointer.hidden = !flying;
        write('distance', formatDistance(marker.distanceKm));
      }
      const danger = !flying ? 0
        : spec.storm ? (flight.elapsed / spec.limit) ** 2 * 0.9
        : spec.radiation ? (1 - flight.shield) * 0.8 : 0;
      root.current.style.setProperty('--danger', danger.toFixed(3));
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [sound]);

  const startDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (stick.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    stick.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
  };
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const s = stick.current;
    if (s?.id !== e.pointerId) return;
    s.dx = e.clientX - s.x;
    s.dy = e.clientY - s.y;
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (stick.current?.id === e.pointerId) stick.current = undefined;
  };
  const boostOn = () => { touchBoost.current = true; };
  const boostOff = () => { touchBoost.current = false; };

  return (
    <div className="instruments" ref={root} data-stage={stage}>
      <div className="danger" />
      {stage === 'lost' && <div className="flash" />}
      <div className="stick" onPointerDown={startDrag} onPointerMove={drag} onPointerUp={endDrag} onPointerCancel={endDrag} />
      <div className="pointer" data-part="pointer" data-testid="pointer" hidden>
        <i /><span data-part="distance" />
      </div>
      <div className="clock">
        <span className="seconds" data-part="time" data-testid="flight-time" />
        <span className="split" data-part="split" />
        <small>{mission.storm ? 'until the storm' : `★★★ under ${mission.gold} s`}</small>
      </div>
      <p className="gates"><span data-part="gates" data-testid="gates" /> <small>gates</small></p>
      <p className="count-in" data-part="count" />
      <p className="warning praise" data-part="praise" />
      <p className="warning" role="alert" data-part="warning" />
      <div className="gauges">
        <div className="gauge"><span>Boost</span><div><b data-part="boost" /></div></div>
        {mission.radiation && <div className="gauge shield"><span>Shield</span><div><b data-part="shield" /></div></div>}
        {armour > 0 && (mission.id === 'broken-moon' || mission.id === 'ring-dive') && (
          <div className="gauge"><span>Armour</span><i data-part="armour" /></div>
        )}
        <p><span data-part="speed" /><span data-part="height" /></p>
      </div>
      <button
        type="button" className="touch-boost" tabIndex={-1}
        onPointerDown={boostOn} onPointerUp={boostOff} onPointerCancel={boostOff} onPointerLeave={boostOff}
      >
        Boost
      </button>
    </div>
  );
}

/** The game part: pick a mission, fly it, and see the result. */
export function FlightHud() {
  const stage = useUiStore((s) => s.flight?.stage);
  const watching = useUiStore((s) => s.flight?.watching ?? false);
  const hangar = useUiStore((s) => s.hangar);
  const onTrip = useUiStore((s) => s.trip !== null);
  const muted = useUiStore((s) => s.muted);
  const pauseFlight = useUiStore((s) => s.pauseFlight);
  const toggleMuted = useUiStore((s) => s.toggleMuted);
  const watchFlight = useUiStore((s) => s.watchFlight);
  const sound = useRef<FlightSound>(undefined);

  // Browsers allow sound only after a click or key press, and starting a mission is one.
  useEffect(() => {
    if (stage === 'flying') sound.current ??= createFlightSound(useUiStore.getState().muted);
  }, [stage]);
  useEffect(() => sound.current?.mute(muted), [muted]);
  useEffect(() => () => {
    sound.current?.close();
    sound.current = undefined;
  }, []);

  if (onTrip) return <MoonTrip />;
  if (!stage) return hangar ? <Hangar /> : <MissionPicker />;
  return (
    <div className="flight">
      <Instruments sound={sound} />
      <div className="buttons flight-tools">
        <button type="button" onClick={toggleMuted}>{muted ? 'Sound on' : 'Sound off'}</button>
        {watching && <button type="button" autoFocus onClick={() => watchFlight(false)}>Skip replay</button>}
        {stage === 'flying' && <button type="button" onClick={() => pauseFlight(true)}>Pause</button>}
      </div>
      {watching && <p className="replay-label">Replay</p>}
      {stage !== 'flying' && !watching && <FlightCard key={stage} />}
    </div>
  );
}
