import { canBuy, nextCost, paintOpen, pointsLeft } from '../engines/flight/progress';
import { MAX_LEVEL, PAINTS, UPGRADES } from '../engines/flight/upgrades';
import { useUiStore } from '../stores/uiStore';

/** The player's ship: spend points on upgrades and choose a paint. */
export function Hangar() {
  const progress = useUiStore((s) => s.progress);
  const saved = useUiStore((s) => s.progressSaved);
  const { buyUpgrade, setPaint, chooseMission } = useUiStore.getState();
  return (
    <section className="mission-picker hangar" aria-label="Your ship">
      <h2>Your ship</h2>
      <p className="points"><span data-testid="points">{pointsLeft(progress)}</span> points to spend</p>
      <ul>
        {UPGRADES.map(({ id, name, text }) => {
          const level = progress.levels[id];
          const cost = nextCost(progress, id);
          return (
            <li key={id}>
              <span>
                {name}
                <span className="level" role="img" aria-label={`Level ${level} of ${MAX_LEVEL}`}>
                  {Array.from({ length: MAX_LEVEL }, (_, i) => <i key={i} data-on={i < level} />)}
                </span>
                <small>{text}</small>
              </span>
              {cost === undefined ? <span className="full">Full</span> : (
                <button type="button" aria-label={`Buy ${name} for ${cost} points`} disabled={!canBuy(progress, id)} onClick={() => buyUpgrade(id)}>
                  {cost}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <h3>Paint</h3>
      <div className="paints">
        {PAINTS.map(({ id, name, needs, hull, accent }) => {
          const open = paintOpen(progress, id);
          return (
            <button key={id} type="button" disabled={!open} aria-pressed={progress.paint === id} onClick={() => setPaint(id)}>
              <i style={{ background: `linear-gradient(135deg, ${hull} 62%, ${accent} 62%)` }} />
              {name}
              {!open && <small>{needs} ★</small>}
            </button>
          );
        })}
      </div>
      <div className="buttons"><button type="button" className="primary" onClick={chooseMission}>Missions</button></div>
      {!saved && <p className="note">The browser did not allow this to be saved.</p>}
      <p className="note">Every flight earns points, even a crash. The ship and its upgrades are invented.</p>
    </section>
  );
}
