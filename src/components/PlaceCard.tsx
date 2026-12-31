import { nameOf } from '../engines/missions/voyager2';
import { useUiStore } from '../stores/uiStore';
import { INTRO } from './intro';

/** Name and one plain sentence for the place in view. Everything else is one click away. */
export function PlaceCard() {
  const focus = useUiStore((s) => s.focus);
  const hasFlares = useUiStore((s) => s.solarStatus === 'ready');
  const openPanel = useUiStore((s) => s.setPanel);
  const goToFlare = useUiStore((s) => s.goToFlare);
  return (
    <section className="card" aria-label="Place in view">
      <h2>{nameOf(focus)}</h2>
      <p>{INTRO[focus]}</p>
      <div className="buttons">
        <button type="button" onClick={() => openPanel('info')}>More facts</button>
        {focus === 'sun' && hasFlares && (
          <button type="button" onClick={() => goToFlare(-1)}>Watch a real solar flare</button>
        )}
      </div>
    </section>
  );
}
