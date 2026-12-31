import { useState } from 'react';
import { BODIES } from '../engines/astronomy/bodies';
import { MAX_NAME_LENGTH } from '../engines/universe/savedViews';
import { parseView } from '../engines/universe/viewLink';
import { useUiStore } from '../stores/uiStore';
import { formatUtc } from '../utilities/format';

function describe(link: string): string {
  const view = parseView(link)?.view;
  return view ? `${BODIES[view.body].name}, ${formatUtc(view.utcMs)}` : '';
}

export function SavedPanel() {
  const [name, setName] = useState('');
  const { savedViews, saveView, deleteView, openLink } = useUiStore();
  return (
    <section aria-label="Saved views">
      <h2>Saved views</h2>
      <form
        className="save-form"
        onSubmit={(e) => {
          e.preventDefault();
          saveView(name);
          setName('');
        }}
      >
        <input
          value={name}
          maxLength={MAX_NAME_LENGTH}
          placeholder="Name this view"
          aria-label="Name for the current view"
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" disabled={!name.trim()}>Save</button>
      </form>
      {savedViews.length === 0 ? (
        <p>Save the current body, date and camera angle to come back to it later.</p>
      ) : (
        <ul className="rows">
          {savedViews.map((view) => (
            <li key={view.id}>
              <button type="button" onClick={() => openLink(view.link)}>
                <span>{view.name}</span>
                <small>{describe(view.link)}</small>
              </button>
              <button
                type="button"
                className="delete"
                aria-label={`Delete ${view.name}`}
                onClick={() => deleteView(view.id)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="note">Kept in this browser only.</p>
    </section>
  );
}
