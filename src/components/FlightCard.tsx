import { useEffect, useRef } from 'react';
import type { Loss } from '../engines/flight/flight';
import { missionById, MISSIONS } from '../engines/flight/missions';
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
  const best = useUiStore((s) => (flight ? s.records[flight.id] : undefined));
  const saved = useUiStore((s) => s.recordsSaved);
  const { fly, pauseFlight, openMission, chooseMission, leaveFlight } = useUiStore.getState();
  const main = useRef<HTMLButtonElement>(null);
  const stage = flight?.stage ?? 'briefing';
  useEffect(() => {
    const timer = setTimeout(() => main.current?.focus(), CARD_DELAY_MS[stage]);
    return () => clearTimeout(timer);
  }, [stage]);
  if (!flight) return null;

  const mission = missionById(flight.id);
  const next = MISSIONS[MISSIONS.indexOf(mission) + 1];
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
          <h2>{mission.title}</h2>
          <p>{mission.briefing}</p>
          <p className="danger-text">{mission.danger}</p>
          <Controls />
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
          <div className="buttons">
            <button type="button" className="primary" ref={main} onClick={fly}>Try again</button>
            <button type="button" onClick={chooseMission}>All missions</button>
          </div>
        </>
      )}
      {stage === 'won' && (
        <>
          <Stars count={stars} />
          <h2>{mission.storm ? 'You are safe' : `${mission.title}: done`}</h2>
          <p className="result">{seconds.toFixed(1)} s</p>
          <p>
            {previous !== undefined && seconds < previous && `New best, ${(previous - seconds).toFixed(1)} s faster. `}
            {previous !== undefined && seconds >= previous && best !== undefined && `Your best is ${best.toFixed(1)} s. `}
            {stars < 3 && `${stars === 1 ? 'Two' : 'Three'} stars need ${goal} s.`}
          </p>
          {!saved && <p className="note">The browser did not allow this time to be saved.</p>}
          <div className="buttons">
            {next && <button type="button" className="primary" ref={main} onClick={() => openMission(next.id)}>Next: {next.title}</button>}
            <button type="button" className={next ? '' : 'primary'} ref={next ? undefined : main} onClick={fly}>Fly again</button>
            <button type="button" onClick={next ? chooseMission : leaveFlight}>{next ? 'All missions' : 'Explore'}</button>
          </div>
        </>
      )}
    </section>
  );
}
