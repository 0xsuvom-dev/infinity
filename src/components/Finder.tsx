import { useEffect, useRef, useState } from 'react';
import { BODIES, BODY_IDS } from '../engines/astronomy/bodies';
import { useUiStore } from '../stores/uiStore';

/** Type to filter, Enter to go to the first match. The `/` key opens the menu here. */
export function Finder() {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const finding = useUiStore((s) => s.finding);
  const focusBody = useUiStore((s) => s.focusBody);
  const words = query.trim().toLowerCase();
  const matches = words
    ? BODY_IDS.filter((id) =>
        `${BODIES[id].name} ${BODIES[id].classification}`.toLowerCase().includes(words),
      )
    : [];

  useEffect(() => {
    if (finding) input.current?.focus();
  }, [finding]);

  return (
    <form
      className="finder"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (matches[0]) focusBody(matches[0]);
      }}
    >
      <input
        ref={input}
        type="search"
        value={query}
        placeholder="Find a place"
        aria-label="Find a place"
        autoComplete="off"
        onChange={(e) => setQuery(e.target.value)}
      />
      {matches.length > 0 && (
        <ul className="rows">
          {matches.map((id) => (
            <li key={id}>
              <button type="button" onClick={() => focusBody(id)}>{BODIES[id].name}</button>
            </li>
          ))}
        </ul>
      )}
      {words && matches.length === 0 && <p>No match. Try a name, or “giant”.</p>}
    </form>
  );
}
