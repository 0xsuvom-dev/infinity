import { useEffect } from 'react';
import { CRAFT_ID } from '../engines/missions/craft';
import { simulation } from '../engines/universe/simulation';
import { STAMPS, stampCount } from '../engines/universe/passport';
import { useUiStore } from '../stores/uiStore';
import { CraftFacts } from './CraftFacts';
import { Destinations } from './Destinations';
import { FlightHud } from './FlightHud';
import { EventsPanel } from './EventsPanel';
import { GraphicsPanel } from './GraphicsPanel';
import { Guide } from './Guide';
import { InfoPanel } from './InfoPanel';
import { MainMenu } from './MainMenu';
import { MissionsPanel } from './MissionsPanel';
import { PassportPanel } from './PassportPanel';
import { PlaceCard } from './PlaceCard';
import { SavedPanel } from './SavedPanel';
import { StampNotice } from './StampNotice';
import { StartScreen } from './StartScreen';
import { TimeControls } from './TimeControls';
import { TourCaption } from './TourCaption';
import { useLiveText } from './useLiveText';

const MESSAGE_MS = 10_000;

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

function SidePanel() {
  const focus = useUiStore((s) => s.focus);
  const panel = useUiStore((s) => s.panel);
  const setPanel = useUiStore((s) => s.setPanel);
  const stamps = useUiStore((s) => stampCount(s.passport));
  return (
    <aside className="side">
      <div className="buttons">
        {panel !== 'passport' && (
          <button type="button" onClick={() => setPanel('passport')}>
            Passport <span className="count">{stamps}/{STAMPS.length}</span>
          </button>
        )}
        {panel !== 'menu' && <button type="button" onClick={() => setPanel('menu')}>Menu</button>}
        {panel !== null && <button type="button" onClick={() => setPanel(null)}>Close</button>}
      </div>
      {panel !== null && (
        <div className="side-content">
          {panel === 'menu' && <MainMenu />}
          {panel === 'passport' && <PassportPanel />}
          {/* Remounting per body refreshes the live values immediately. */}
          {panel === 'info' &&
            (focus === CRAFT_ID ? <CraftFacts /> : <InfoPanel key={focus} id={focus} />)}
          {panel === 'events' && <EventsPanel />}
          {panel === 'missions' && <MissionsPanel />}
          {panel === 'saved' && <SavedPanel />}
          {panel === 'graphics' && <GraphicsPanel />}
        </div>
      )}
    </aside>
  );
}

function PerformanceReadout() {
  const ref = useLiveText<HTMLParagraphElement>(readPerformance);
  return <p className="performance" ref={ref} data-testid="performance" />;
}

function Message() {
  const message = useUiStore((s) => s.message);
  const setMessage = useUiStore((s) => s.setMessage);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [message, setMessage]);
  return <p className="message" role="status">{message}</p>;
}

function MapNotice() {
  const toggleMap = useUiStore((s) => s.toggleMap);
  return (
    <div className="map-notice">
      <p>Map: not to scale</p>
      <button type="button" onClick={toggleMap}>Leave the map</button>
    </div>
  );
}

/** Only what the moment needs: tools for time, the map and the tour appear while in use. */
export function Hud() {
  const screen = useUiStore((s) => s.screen);
  const touring = useUiStore((s) => s.tour !== null);
  const panel = useUiStore((s) => s.panel);
  const live = useUiStore((s) => s.live);
  const map = useUiStore((s) => s.map);
  const showPerformance = useUiStore((s) => s.showPerformance);
  if (screen === 'start') return <StartScreen />;
  if (screen === 'flight') return <FlightHud />;
  return (
    <div className="hud">
      <h1>INFINITY</h1>
      <SidePanel />
      <div className="news">
        <StampNotice />
        <Message />
      </div>
      <TourCaption />
      {!touring && panel === null && <Guide />}
      {!touring && <PlaceCard />}
      <div className="tools">
        {showPerformance && <PerformanceReadout />}
        {map && <MapNotice />}
        {!live && <TimeControls />}
      </div>
      {!touring && <Destinations />}
    </div>
  );
}
