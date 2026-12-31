import { simulation } from '../engines/universe/simulation';
import { encodeView } from '../engines/universe/viewLink';
import { currentView, useUiStore, type Panel } from '../stores/uiStore';
import { Destinations } from './Destinations';
import { EventsPanel } from './EventsPanel';
import { GraphicsPanel } from './GraphicsPanel';
import { InfoPanel } from './InfoPanel';
import { SavedPanel } from './SavedPanel';
import { TimeControls } from './TimeControls';
import { useLiveText } from './useLiveText';

const readPerformance = () => {
  const { fps, medianMs, p95Ms } = simulation.frameStats.summarize();
  return [
    `${fps.toFixed(0)} fps`,
    `median ${medianMs.toFixed(1)} ms`,
    `p95 ${p95Ms.toFixed(1)} ms`,
    `${simulation.drawCalls} draws`,
    `${simulation.triangles.toLocaleString('en-US')} tris`,
  ].join('  ·  ');
};

const PANELS: readonly { id: Panel; label: string }[] = [
  { id: 'info', label: 'Facts' },
  { id: 'events', label: 'Events' },
  { id: 'saved', label: 'Saved' },
  { id: 'graphics', label: 'Graphics' },
];

function SidePanel() {
  const focus = useUiStore((s) => s.focus);
  const panel = useUiStore((s) => s.panel);
  const setPanel = useUiStore((s) => s.setPanel);
  return (
    <aside className="side">
      <div className="tabs">
        {PANELS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={panel === id} onClick={() => setPanel(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="side-content">
        {/* Remounting per body refreshes the live values immediately. */}
        {panel === 'info' && <InfoPanel key={focus} id={focus} />}
        {panel === 'events' && <EventsPanel />}
        {panel === 'saved' && <SavedPanel />}
        {panel === 'graphics' && <GraphicsPanel />}
      </div>
    </aside>
  );
}

function PerformanceReadout() {
  const ref = useLiveText<HTMLParagraphElement>(readPerformance);
  return <p className="performance" ref={ref} data-testid="performance" />;
}

function ViewControls() {
  const map = useUiStore((s) => s.map);
  const showOrbits = useUiStore((s) => s.showOrbits);
  const showPerformance = useUiStore((s) => s.showPerformance);
  const message = useUiStore((s) => s.message);
  const toggleMap = useUiStore((s) => s.toggleMap);
  const toggleOrbits = useUiStore((s) => s.toggleOrbits);
  const setMessage = useUiStore((s) => s.setMessage);

  const copyLink = async () => {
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
  };

  return (
    <footer>
      {showPerformance && <PerformanceReadout />}
      <p className="message" role="status">{message}</p>
      <div className="buttons">
        <button type="button" aria-pressed={map} onClick={toggleMap}>Map</button>
        <button type="button" aria-pressed={showOrbits} onClick={toggleOrbits}>Orbits</button>
        <button type="button" onClick={() => void copyLink()}>Copy link</button>
      </div>
      <p className={map ? 'scale-warning' : undefined}>
        {map
          ? 'Not to scale: distances compressed, bodies enlarged.'
          : 'True scale.'}{' '}
        Stars are decorative.
      </p>
    </footer>
  );
}

export function Hud() {
  return (
    <div className="hud">
      <header>
        <h1>INFINITY</h1>
        <Destinations />
      </header>
      <SidePanel />
      <TimeControls />
      <ViewControls />
    </div>
  );
}
