import { BODIES } from '../engines/astronomy/bodies';
import { MISSIONS } from '../engines/flight/missions';
import { canBuy, HARD_NEEDS, isOpen, MAX_STARS, pointsLeft, starsOf, starsOfTrip, totalStars } from '../engines/flight/progress';
import { UPGRADE_IDS } from '../engines/flight/upgrades';
import { useUiStore } from '../stores/uiStore';

export function Stars({ count }: { count: number }) {
  return (
    <span className="stars" role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => <i key={n} data-on={n <= count}>★</i>)}
    </span>
  );
}

export function MissionPicker() {
  const progress = useUiStore((s) => s.progress);
  const { openMission, openHangar, planTrip, leaveFlight } = useUiStore.getState();
  const upgradeReady = UPGRADE_IDS.some((id) => canBuy(progress, id));
  return (
    <section className="mission-picker" aria-label="Choose a mission">
      <h2>Missions <span className="count">{totalStars(progress)}/{MAX_STARS} ★</span></h2>
      <button type="button" className="ship-button" data-ready={upgradeReady} onClick={openHangar}>
        <span>Your ship<small>{upgradeReady ? 'You can buy an upgrade' : 'Upgrades and paint'}</small></span>
        <span>{pointsLeft(progress)} points</span>
      </button>
      <button type="button" className="ship-button" onClick={planTrip}>
        <span>To the Moon<small>Plan a real path, then brake into orbit</small></span>
        <Stars count={starsOfTrip(progress)} />
      </button>
      <ol>
        {MISSIONS.map(({ id, title, pitch, body, needs }) => {
          const open = isOpen(progress, id);
          const hardOpen = isOpen(progress, id, true);
          const best = progress.best[id];
          return (
            <li key={id}>
              <button type="button" disabled={!open} onClick={() => openMission(id)}>
                <span className="dot" style={{ background: BODIES[body].color }} />
                <span>{title}<small>{open ? pitch : `Opens with ${needs} ${needs === 1 ? 'star' : 'stars'}`}</small></span>
                {open && <span className="score"><Stars count={starsOf(progress, id)} /><small>{best === undefined ? 'Not flown' : `${best.toFixed(1)} s`}</small></span>}
              </button>
              {hardOpen && (
                <button type="button" className="hard" aria-label={`${title}, hard`} onClick={() => openMission(id, true)}>
                  <span>Hard</span><Stars count={starsOf(progress, id, true)} />
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <div className="buttons"><button type="button" onClick={leaveFlight}>Explore instead</button></div>
      <p className="note">
        {HARD_NEEDS} stars in a mission open its hard version. These missions are made up. The planets, their sizes, distances and gravity are real.
      </p>
    </section>
  );
}
