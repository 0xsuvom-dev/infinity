import { useState } from 'react';
import { BODIES, BODY_IDS } from '../engines/astronomy/bodies';
import { useUiStore } from '../stores/uiStore';
import { FINDER_ID } from './useCameraInput';

/** Celestial body finder: type to filter, Enter to go to the first match. */
export function Destinations() {
  const [query, setQuery] = useState('');
  const focus = useUiStore((s) => s.focus);
  const focusBody = useUiStore((s) => s.focusBody);
  const words = query.trim().toLowerCase();
  const matches = BODY_IDS.filter((id) =>
    `${BODIES[id].name} ${BODIES[id].classification}`.toLowerCase().includes(words),
  );

  return (
    <nav className="destinations" aria-label="Destinations">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const first = matches[0];
          if (!words || !first) return;
          focusBody(first);
          setQuery('');
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <input
          id={FINDER_ID}
          type="search"
          value={query}
          placeholder="Find a body"
          aria-label="Find a celestial body"
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            setQuery('');
            e.currentTarget.blur();
          }}
        />
      </form>
      <ul>
        {matches.map((id) => (
          <li key={id}>
            <button
              type="button"
              aria-current={id === focus ? 'location' : undefined}
              onClick={() => focusBody(id)}
            >
              {BODIES[id].name}
            </button>
          </li>
        ))}
      </ul>
      {matches.length === 0 && <p>No match. Try a name, or “giant”.</p>}
    </nav>
  );
}
