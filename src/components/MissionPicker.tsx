import { BODIES } from '../engines/astronomy/bodies';
import { MISSIONS } from '../engines/flight/missions';
import { MAX_STARS, starsOf, totalStars } from '../engines/flight/records';
import { useUiStore } from '../stores/uiStore';

export function Stars({ count }: { count: number }) {
  return (
    <span className="stars" role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => <i key={n} data-on={n <= count}>★</i>)}
    </span>
  );
}

export function MissionPicker() {
  const records = useUiStore((s) => s.records);
  const openMission = useUiStore((s) => s.openMission);
  const leaveFlight = useUiStore((s) => s.leaveFlight);
  return (
    <section className="mission-picker" aria-label="Choose a mission">
      <h2>Missions <span className="count">{totalStars(records)}/{MAX_STARS} ★</span></h2>
      <ol>
        {MISSIONS.map(({ id, title, pitch, body }) => {
          const best = records[id];
          return (
            <li key={id}>
              <button type="button" onClick={() => openMission(id)}>
                <span className="dot" style={{ background: BODIES[body].color }} />
                <span>{title}<small>{pitch}</small></span>
                <span className="score"><Stars count={starsOf(records, id)} /><small>{best === undefined ? 'Not flown' : `${best.toFixed(1)} s`}</small></span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="buttons"><button type="button" onClick={leaveFlight}>Explore instead</button></div>
      <p className="note">These missions are made up. The planets, their sizes, distances and gravity are real.</p>
    </section>
  );
}
