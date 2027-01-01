import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createFlightSound, type FlightSound } from '../engines/audio/flightSound';
import {
  advice, changePlan, forecast, FUEL_KM_S, moonDistance, moonOrbit, PLAN_LIMITS, STAR_FUEL, type Advice, type Forecast, type Plan, type TripLoss,
} from '../engines/flight/moonTrip';
import { simulation } from '../engines/universe/simulation';
import { useUiStore } from '../stores/uiStore';
import { formatDistance } from '../utilities/format';
import { Stars } from './MissionPicker';

const MOON_RADIUS_KM = 1737.4;
const CARD_DELAY_MS = 900;

const LOSSES: Readonly<Record<TripLoss, readonly [title: string, text: string]>> = {
  moon: ['You hit the Moon', 'Plan to pass a little higher, or let go of the brake sooner.'],
  earth: ['You fell back to Earth', 'Gravity pulled you back. Push a little harder at the start.'],
  missed: ['You flew past the Moon', 'You were too fast to stay. Brake when you are lowest, until the path closes.'],
  away: ['Lost in space', 'You never met the Moon. Change the start until the line reaches it.'],
};
const ADVICE: Readonly<Record<Advice, readonly [text: string, urgent: boolean]>> = {
  coasting: ['On your way to the Moon', false],
  ready: ['Get ready to brake', false],
  brake: ['Hold Space to brake!', true],
  late: ['Brake now, or you fly past!', true],
  more: ['More! The path is still too wide', true],
  release: ['In orbit! Let go', false],
  hit: ['You are going to hit the Moon', true],
};

function describe(result: Forecast): { text: string; good: boolean } {
  switch (result.kind) {
    case 'hit': return { text: 'You hit the Moon. So close!', good: false };
    case 'pass': return { text: `You pass ${formatDistance(result.heightKm)} above the Moon. Good to go!`, good: true };
    case 'miss': {
      const why = {
        short: 'Too weak: you fall back before you get there.',
        ahead: `You get there before the Moon, and miss it by ${formatDistance(result.heightKm)}.`,
        behind: `The Moon is already gone. You miss it by ${formatDistance(result.heightKm)}.`,
      };
      return { text: why[result.where], good: false };
    }
  }
}

const readForecast = (): Forecast =>
  simulation.trip ? forecast(simulation.trip) : { kind: 'miss', heightKm: 0, where: 'short' };

function Dial({ label, name, plan, onChange, format }: {
  label: string; name: keyof Plan; plan: Plan; onChange: (plan: Plan) => void; format: (value: number) => string;
}) {
  const { min, max, step } = PLAN_LIMITS[name];
  const value = plan[name];
  const set = (next: number) => onChange({ ...plan, [name]: Math.min(Math.max(next, min), max) });
  return (
    <div className="dial">
      <label htmlFor={`trip-${name}`}>{label}</label>
      <span aria-hidden="true">{format(value)}</span>
      <button type="button" aria-label={`${label}: a little less`} onClick={() => set(value - step)}>−</button>
      <input
        id={`trip-${name}`} type="range" min={min} max={max} step={step} value={value}
        aria-valuetext={format(value)} onChange={(e) => set(e.target.valueAsNumber)}
      />
      <button type="button" aria-label={`${label}: a little more`} onClick={() => set(value + step)}>+</button>
    </div>
  );
}

function PlanCard() {
  const { launchTrip, chooseMission } = useUiStore.getState();
  const [plan, setPlan] = useState<Plan>(() => simulation.trip?.plan ?? { angle: 0, burn: 0 });
  const [result, setResult] = useState(readForecast);
  const change = (next: Plan) => {
    if (!simulation.trip) return;
    changePlan(simulation.trip, next);
    setPlan(next);
    setResult(readForecast());
  };
  const { text, good } = describe(result);
  const start = (e: FormEvent) => {
    e.preventDefault();
    launchTrip();
  };
  return (
    <form className="flight-card trip-card" aria-label="Plan your trip" onSubmit={start}>
      <h2>To the Moon</h2>
      <p>You circle Earth. Choose where to fire the engine, and how hard. The line shows where you will go.</p>
      <Dial label="Where to start" name="angle" plan={plan} onChange={change} format={(v) => `${v.toFixed(1)}°`} />
      <Dial label="How hard to push" name="burn" plan={plan} onChange={change} format={(v) => `${v.toFixed(3)} km/s`} />
      <p className="forecast" data-good={good} role="status">{text}</p>
      <div className="buttons">
        <button type="submit" className={good ? 'primary' : ''}>{good ? 'Go' : 'Go anyway'}</button>
        <button type="button" onClick={chooseMission}>All missions</button>
      </div>
      <p className="note">
        Gravity, sizes and the Moon’s place are real. It is the evening of 2 April 2026, when four astronauts left for
        the Moon on Artemis II. Your ship is invented, and drawn much bigger than it is.
      </p>
    </form>
  );
}

function ResultCard() {
  const trip = useUiStore((s) => s.trip);
  const saved = useUiStore((s) => s.progressSaved);
  const { planTrip, chooseMission } = useUiStore.getState();
  const main = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => main.current?.focus(), CARD_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  // The ship flies on behind the card, but the result is of the moment it ended.
  const [end] = useState(() => {
    const { trip: flown } = simulation;
    return flown && { fuel: flown.fuel, days: flown.motion.seconds / 86_400, ...moonOrbit(flown) };
  });
  if (!trip || !end) return null;
  const won = trip.stage === 'won';
  const [title, text] = won ? ['You are in orbit around the Moon', ''] : LOSSES[trip.loss ?? 'away'];
  const stars = trip.stars ?? 1;
  const percent = (fuel: number) => `${Math.round((fuel / FUEL_KM_S) * 100)}%`;
  return (
    <section className="flight-card" aria-label="Result" style={{ animationDelay: `${CARD_DELAY_MS}ms` }}>
      {won && <Stars count={stars} />}
      <h2>{title}</h2>
      {won ? (
        <>
          <p>It took {end.days.toFixed(1)} days. Your orbit is between {formatDistance(end.lowKm)} and {formatDistance(end.highKm)} high.</p>
          <p>
            {percent(end.fuel)} of the fuel is left.
            {stars < 3 && ` ${stars === 1 ? 'Two' : 'Three'} stars need ${percent(stars === 1 ? STAR_FUEL.two : STAR_FUEL.three)}: push softer at the start, and pass lower.`}
          </p>
        </>
      ) : <p>{text}</p>}
      <p className="points">+{trip.points ?? 0} points</p>
      {(trip.opened ?? []).length > 0 && (
        <ul className="opened" aria-label="New">{trip.opened?.map((item) => <li key={item}>{item}</li>)}</ul>
      )}
      {!saved && <p className="note">The browser did not allow this to be saved.</p>}
      <div className="buttons">
        <button type="button" className="primary" ref={main} onClick={planTrip}>{won ? 'Fly again' : 'Change the plan'}</button>
        <button type="button" onClick={chooseMission}>All missions</button>
      </div>
    </section>
  );
}

/** Everything on screen during the trip. Live values are written outside React, once per frame. */
export function MoonTrip() {
  const stage = useUiStore((s) => s.trip?.stage);
  const muted = useUiStore((s) => s.muted);
  const { toggleMuted, planTrip } = useUiStore.getState();
  const root = useRef<HTMLDivElement>(null);
  const sound = useRef<FlightSound>(undefined);

  useEffect(() => {
    // Browsers allow sound only after a click or key press, and leaving is one.
    if (stage === 'flying') sound.current ??= createFlightSound(useUiStore.getState().muted);
  }, [stage]);
  useEffect(() => sound.current?.mute(muted), [muted]);
  useEffect(() => () => {
    sound.current?.close();
    sound.current = undefined;
  }, []);

  useEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;
    /** A key held since the flight must not press a button that appears afterwards. */
    let held = false;
    const hold = (on: boolean) => {
      if (simulation.trip) simulation.trip.brake = on;
    };
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const ui = useUiStore.getState();
      const flying = ui.trip?.stage === 'flying';
      if (e.code === 'Space' && (flying || held)) {
        e.preventDefault();
        if (flying) {
          held = true;
          hold(true);
        }
      } else if (e.repeat) return;
      else if (ui.trip?.stage !== 'plan' && (e.code === 'KeyR' || e.code === 'Escape')) ui.planTrip();
      else if (e.code === 'KeyM') ui.toggleMuted();
    }, { signal });
    window.addEventListener('keyup', (e) => {
      if (e.code !== 'Space') return;
      if (held) e.preventDefault();
      held = false;
      hold(false);
    }, { signal });
    window.addEventListener('blur', () => {
      held = false;
      hold(false);
    }, { signal });
    return () => listeners.abort();
  }, []);

  useEffect(() => {
    let frame = 0;
    const find = (name: string) => root.current?.querySelector<HTMLElement>(`[data-part='${name}']`);
    const write = (name: string, text: string) => {
      const element = find(name);
      if (element && element.textContent !== text) element.textContent = text;
    };
    const update = () => {
      frame = requestAnimationFrame(update);
      const { trip, tripMarks } = simulation;
      if (!trip) return;
      for (const name of ['earth', 'moon', 'meeting'] as const) {
        const mark = find(name);
        if (!mark) continue;
        const { x, y, shown } = tripMarks[name];
        mark.hidden = !shown;
        mark.style.left = `${50 + x * 50}%`;
        mark.style.top = `${50 - y * 50}%`;
      }
      const flying = trip.phase === 'flying';
      for (const event of trip.events.splice(0)) {
        sound.current?.play(event);
        if (event === 'won' || event === 'lost') useUiStore.getState().endTrip();
      }
      sound.current?.engine(trip.braking || (flying && trip.played < 1.2) ? 0.9 : 0);
      if (!flying) return;
      const [text, urgent] = ADVICE[advice(trip)];
      write('advice', text);
      const line = find('advice');
      if (line) line.dataset['urgent'] = String(urgent);
      write('day', `Day ${Math.floor(trip.motion.seconds / 86_400) + 1}`);
      write('height', `${formatDistance(Math.max(moonDistance(trip) - MOON_RADIUS_KM, 0))} to the Moon`);
      const fuel = find('fuel');
      if (fuel) {
        fuel.style.scale = `${trip.fuel / FUEL_KM_S} 1`;
        fuel.dataset['low'] = String(trip.fuel < 0.15 * FUEL_KM_S);
      }
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, []);

  const brake = (on: boolean) => () => {
    if (simulation.trip) simulation.trip.brake = on;
  };
  return (
    <div className="trip" ref={root}>
      <span className="trip-mark" data-part="earth" hidden>Earth</span>
      <span className="trip-mark" data-part="moon" hidden>{stage === 'plan' ? 'Moon now' : 'Moon'}</span>
      <span className="trip-mark meeting" data-part="meeting" hidden><i />Moon on arrival</span>
      {stage === 'flying' && (
        <>
          <p className="trip-day" data-part="day" />
          <p className="trip-advice" role="status" data-part="advice" />
          <div className="gauges">
            <div className="gauge"><span>Fuel</span><div><b data-part="fuel" /></div></div>
            <p><span data-part="height" /></p>
          </div>
          <button
            type="button" className="touch-boost" tabIndex={-1}
            onPointerDown={brake(true)} onPointerUp={brake(false)} onPointerCancel={brake(false)} onPointerLeave={brake(false)}
          >
            Brake
          </button>
        </>
      )}
      <div className="buttons flight-tools">
        <button type="button" onClick={toggleMuted}>{muted ? 'Sound on' : 'Sound off'}</button>
        {stage === 'flying' && <button type="button" onClick={planTrip}>Back to the plan</button>}
      </div>
      {stage === 'plan' && <PlanCard />}
      {(stage === 'won' || stage === 'lost') && <ResultCard key={stage} />}
    </div>
  );
}
