import { useEffect, useMemo, useRef } from 'react';
import type { Loss } from '../engines/flight/flight';
import { loadRun, secondsOf } from '../engines/flight/recording';
import { MISSIONS } from '../engines/flight/missions';
import { canBuy, isOpen, totalStars, versionOf } from '../engines/flight/progress';
import { UPGRADE_IDS } from '../engines/flight/upgrades';
import { useUiStore } from '../stores/uiStore';
import { Stars } from './MissionPicker';

const LOSSES: Readonly<Record<Loss, readonly [title: string, text: string]>> = {
  crash: ['You crashed', 'Too low, too fast. Pull up earlier.'],
  rock: ['Hit by a rock', 'Look past the next piece and steer early. Brake if you need time.'],
  rings: ['Hit by ice', 'You crossed the rings where they are thick. Aim for the middle of the ring of light.'],
  radiation: ['Shield gone', 'You stayed low for too long. Boost through the deep part and climb out.'],
  time: ['Too slow', 'The time ran out. Hold Space to boost, and take the inside of the curve.'],
  storm: ['The storm got you', 'You were still in sunlight. Boost early and fly close to Mercury.'],
  away: ['Lost in space', 'You flew too far away. Follow the arrow to the next ring of light.'],
};
/** The explosion plays before the card covers it. */
const CARD_DELAY_MS = { lost: 900, won: 700, briefing: 0, paused: 0, flying: 0 };

function Controls() {
  return (
    <dl className="controls">
      <div><dt><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Steer, or drag</dd></div>
      <div><dt><kbd>Space</kbd></dt><dd>Boost</dd></div>
      <div><dt><kbd>Shift</kbd></dt><dd>Brake for tight turns</dd></div>
      <div><dt><kbd>R</kbd></dt><dd>Start again</dd></div>
    </dl>
  );
}

/** Briefing, pause and result. The main button has the focus, so Enter or Space goes on. */
export function FlightCard() {
  const flight = useUiStore((s) => s.flight);
  const progress = useUiStore((s) => s.progress);
  const saved = useUiStore((s) => s.progressSaved);
  const { fly, pauseFlight, openMission, chooseMission, openHangar, watchFlight, toggleGhost } = useUiStore.getState();
  const ghost = useUiStore((s) => s.ghost);
  const id = flight?.id;
  const isHard = flight?.hard ?? false;
  const run = useMemo(() => (id ? loadRun(window.localStorage, id, isHard) : undefined), [id, isHard]);
  const main = useRef<HTMLButtonElement>(null);
  const stage = flight?.stage ?? 'briefing';
  useEffect(() => {
    const timer = setTimeout(() => main.current?.focus(), CARD_DELAY_MS[stage]);
    return () => clearTimeout(timer);
  }, [stage]);
  if (!flight) return null;

  const { hard } = flight;
  const mission = versionOf(flight.id, hard);
  const best = progress[hard ? 'hard' : 'best'][flight.id];
  const name = hard ? `${mission.title}, hard` : mission.title;
  const next = MISSIONS[MISSIONS.findIndex(({ id }) => id === flight.id) + 1];
  const nextOpen = next !== undefined && isOpen(progress, next.id, hard);
  const upgrade = UPGRADE_IDS.some((id) => canBuy(progress, id)) && (
    <button type="button" className="offer" onClick={openHangar}>Upgrade ship</button>
  );
  const watch = <button type="button" onClick={() => watchFlight(true)}>Watch replay</button>;
  const points = <p className="points">+{flight.points ?? 0} points</p>;
  const [title, text] = LOSSES[flight.loss ?? 'crash'];
  const { seconds = 0, stars = 1, previous } = flight;
  const goal = stars === 1 ? mission.silver : mission.gold;
  return (
    <section
      className="flight-card" aria-label={stage === 'briefing' ? 'Briefing' : stage === 'paused' ? 'Paused' : 'Result'}
      style={{ animationDelay: `${CARD_DELAY_MS[stage]}ms` }}
    >
      {stage === 'briefing' && (
        <>
          <h2>{name}</h2>
          <p>{mission.briefing}{hard && ' The rings of light are smaller and the clock is shorter.'}</p>
          <p className="danger-text">{mission.danger}</p>
          <Controls />
          {run && (
            <p>
              {ghost ? `Race the blue ship: your flight of ${secondsOf(run).toFixed(1)} s, drawn bigger than it is. ` : 'You fly alone. '}
              <button type="button" className="link" onClick={toggleGhost}>{ghost ? 'Fly alone' : 'Race your best flight'}</button>
            </p>
          )}
          <div className="buttons">
            <button type="button" className="primary" ref={main} onClick={fly}>Start</button>
            <button type="button" onClick={chooseMission}>All missions</button>
          </div>
          <p className="note">
            {mission.fact} Your ship, its speed and the rings of light are invented. Time runs {mission.timeScale} times faster.
          </p>
        </>
      )}
      {stage === 'paused' && (
        <>
          <h2>Paused</h2>
          <Controls />
          <div className="buttons">
            <button type="button" className="primary" ref={main} onClick={() => pauseFlight(false)}>Continue</button>
            <button type="button" onClick={fly}>Start again</button>
            <button type="button" onClick={chooseMission}>All missions</button>
          </div>
        </>
      )}
      {stage === 'lost' && (
        <>
          <h2>{title}</h2>
          <p>{text}</p>
          {points}
          <div className="buttons">
            <button type="button" className="primary" ref={main} onClick={fly}>Try again</button>
            {watch}
            {upgrade}
            <button type="button" onClick={chooseMission}>All missions</button>
          </div>
        </>
      )}
      {stage === 'won' && (
        <>
          <Stars count={stars} />
          <h2>{mission.storm ? 'You are safe' : `${name}: done`}</h2>
          <p className="result">{seconds.toFixed(1)} s</p>
          <p>
            {previous !== undefined && seconds < previous && `New best, ${(previous - seconds).toFixed(1)} s faster. `}
            {previous !== undefined && seconds >= previous && best !== undefined && `Your best is ${best.toFixed(1)} s. `}
            {stars < 3 && `${stars === 1 ? 'Two' : 'Three'} stars need ${goal} s.`}
          </p>
          {points}
          {(flight.opened ?? []).length > 0 && (
            <ul className="opened" aria-label="New">
              {flight.opened?.map((text) => <li key={text}>{text}</li>)}
            </ul>
          )}
          {!hard && next && !nextOpen && (
            <p>{next.title} opens with {next.needs - totalStars(progress)} more {next.needs - totalStars(progress) === 1 ? 'star' : 'stars'}.</p>
          )}
          {!saved && <p className="note">The browser did not allow this to be saved.</p>}
          <div className="buttons">
            {nextOpen && <button type="button" className="primary" ref={main} onClick={() => openMission(next.id, hard)}>Next: {next.title}</button>}
            <button type="button" className={nextOpen ? '' : 'primary'} ref={nextOpen ? undefined : main} onClick={fly}>Fly again</button>
            {watch}
            {upgrade}
            <button type="button" onClick={chooseMission}>All missions</button>
          </div>
        </>
      )}
    </section>
  );
}
