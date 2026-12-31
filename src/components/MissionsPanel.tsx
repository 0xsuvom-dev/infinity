import { useEffect } from 'react';
import { MOMENTS, VOYAGER_2 } from '../engines/missions/voyager2';
import { useUiStore, type MissionView } from '../stores/uiStore';

const dayFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', hour: '2-digit', minute: '2-digit',
});

const VIEWS: readonly { view: MissionView; label: string }[] = [
  { view: 'craft', label: 'Close up' },
  { view: 'planet', label: 'By a planet' },
  { view: 'journey', label: 'Whole path' },
];

/** Historical record of one mission: tour, camera views and a sourced timeline. */
export function MissionsPanel() {
  const mission = useUiStore((s) => s.mission);
  const touring = useUiStore((s) => s.tour !== null);
  const loadMission = useUiStore((s) => s.loadMission);
  const viewMission = useUiStore((s) => s.viewMission);
  const goToMoment = useUiStore((s) => s.goToMoment);
  const playTour = useUiStore((s) => s.playTour);
  const stopTour = useUiStore((s) => s.stopTour);

  useEffect(() => void loadMission(), [loadMission]);

  return (
    <section aria-label="Missions">
      <h2>{VOYAGER_2.name}</h2>
      <p>The only spacecraft to visit all four giant planets. Launched in 1977 and still flying.</p>
      {mission === 'loading' && <p className="note">Loading the path</p>}
      {mission === 'failed' && (
        <div className="buttons">
          <p className="note">The path could not be loaded.</p>
          <button type="button" onClick={() => void loadMission()}>Try again</button>
        </div>
      )}
      {mission === 'ready' && (
        <>
          <div className="buttons">
            <button type="button" className="primary" aria-pressed={touring} onClick={touring ? stopTour : () => void playTour()}>
              {touring ? 'Stop the tour' : 'Play the 5-minute tour'}
            </button>
          </div>
          <div className="buttons">
            {VIEWS.map(({ view, label }) => (
              <button key={view} type="button" onClick={() => viewMission(view)}>{label}</button>
            ))}
          </div>
          <ol className="rows">
            {MOMENTS.map((moment) => (
              <li key={moment.id}>
                <button type="button" onClick={() => goToMoment(moment)}>
                  <span>{moment.title}</span>
                  <small>
                    {dayFormat.format(moment.utcMs)}
                    {moment.timeKnown && `, ${timeFormat.format(moment.utcMs)} UTC`}
                  </small>
                  <small>{moment.detail}</small>
                </button>
              </li>
            ))}
          </ol>
          <details>
            <summary>Details and sources</summary>
            <p className="note">
              This is real history. The path comes from JPL Horizons. Until 29 August 1989 it is a
              reconstruction that JPL calls rough; after that it is fitted to tracking data, and from
              1992 it is a prediction.
            </p>
            <p className="note">
              The path begins 63 minutes after liftoff. The launch opens two hours after liftoff, and flybys two hours before closest approach,
              while the planet is sunlit.
            </p>
            <ul className="sources">
              {MOMENTS.map((moment) => (
                <li key={moment.id}>
                  <a href={moment.source} target="_blank" rel="noreferrer">
                    Source for {moment.title}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </section>
  );
}
