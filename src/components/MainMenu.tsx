import { encodeView } from '../engines/universe/viewLink';
import { currentView, useUiStore } from '../stores/uiStore';
import { Finder } from './Finder';

async function copyLink(): Promise<void> {
  const { setMessage } = useUiStore.getState();
  const url = new URL(window.location.href);
  url.hash = encodeView(currentView());
  try {
    await navigator.clipboard.writeText(url.href);
    setMessage('Link to this view copied');
  } catch {
    // Clipboard access can be refused; the address bar is a fallback.
    window.history.replaceState(null, '', url);
    setMessage('Copy the link from the address bar');
  }
}

export function MainMenu() {
  const map = useUiStore((s) => s.map);
  const showOrbits = useUiStore((s) => s.showOrbits);
  const { setPanel, toggleMap, toggleOrbits, openTime, startGuide, showStart, chooseMission } =
    useUiStore.getState();
  const openMap = () => {
    toggleMap();
    setPanel(null);
  };
  return (
    <section aria-label="Menu">
      <Finder />
      <ul className="menu">
        <li>
          <button type="button" onClick={chooseMission}>
            <span>Missions</span>
            <small>Fly fast, dive deep, beat the clock</small>
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setPanel('missions')}>
            <span>Voyager 2</span>
            <small>Fly along on a real space mission</small>
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setPanel('events')}>
            <span>Eclipses and events</span>
            <small>Jump to the day and watch</small>
          </button>
        </li>
        <li>
          <button type="button" onClick={openTime}>
            <span>Time travel</span>
            <small>Speed up time or pick a date</small>
          </button>
        </li>
        <li>
          <button type="button" aria-pressed={map} onClick={openMap}>
            <span>Map</span>
            <small>See all the planets at once</small>
          </button>
        </li>
        <li>
          <button type="button" aria-pressed={showOrbits} onClick={toggleOrbits}>
            <span>Orbit lines</span>
            <small>Show paths even up close</small>
          </button>
        </li>
      </ul>
      <ul className="menu minor">
        <li><button type="button" onClick={() => setPanel('saved')}>Saved views</button></li>
        <li><button type="button" onClick={() => void copyLink()}>Copy a link to this view</button></li>
        <li><button type="button" onClick={() => setPanel('graphics')}>Picture quality</button></li>
        <li><button type="button" onClick={startGuide}>How to move</button></li>
        <li><button type="button" onClick={showStart}>Start screen</button></li>
      </ul>
      <p className="note">
        {map
          ? 'The map is not to scale: distances are squeezed and planets enlarged.'
          : 'Sizes and distances are true to scale.'}{' '}
        The stars are decoration.
      </p>
    </section>
  );
}
