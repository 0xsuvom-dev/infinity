import { BODIES, BODY_IDS } from '../engines/astronomy/bodies';
import { useUiStore } from '../stores/uiStore';

/** Every place to go, in order from the Sun. */
export function Destinations() {
  const focus = useUiStore((s) => s.focus);
  const focusBody = useUiStore((s) => s.focusBody);
  return (
    <nav className="destinations" aria-label="Destinations">
      <ul>
        {BODY_IDS.map((id) => (
          <li key={id}>
            <button
              type="button"
              aria-current={id === focus ? 'location' : undefined}
              onClick={() => focusBody(id)}
            >
              <span className="dot" style={{ background: BODIES[id].color }} />
              {BODIES[id].name}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
