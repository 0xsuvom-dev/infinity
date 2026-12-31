import { useUiStore } from '../stores/uiStore';

/** The first thing a player sees: two choices over a live view of Earth. */
export function StartScreen() {
  const mission = useUiStore((s) => s.mission);
  const explore = useUiStore((s) => s.explore);
  const playTour = useUiStore((s) => s.playTour);
  return (
    <section className="start" aria-label="Start">
      <h1>INFINITY</h1>
      <p>The real Solar System, at its true size.</p>
      <div className="choices">
        <button
          type="button"
          className="primary"
          disabled={mission === 'loading'}
          onClick={() => void playTour()}
        >
          <span>{mission === 'loading' ? 'Getting ready' : 'Fly with Voyager 2'}</span>
          <small>A 5-minute tour past four giant planets</small>
        </button>
        <button type="button" onClick={explore}>
          <span>Explore freely</span>
          <small>Pick any planet and look around</small>
        </button>
      </div>
      {mission === 'failed' && (
        <p role="alert">The tour could not be loaded. Check your connection and try again.</p>
      )}
    </section>
  );
}
