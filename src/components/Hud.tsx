import { BODIES, BODY_IDS, type BodyId } from '../engines/astronomy/bodies';
import { distance } from '../engines/coordinates/vec3';
import { simulation } from '../engines/universe/simulation';
import { TIME_RATES, useUiStore } from '../stores/uiStore';
import { formatDistance, formatLightTime, formatUtc } from '../utilities/format';
import { useLiveText } from './useLiveText';

const focusedPosition = () => simulation.positions[simulation.camera.focus];
const readUtc = () => formatUtc(simulation.utcMs);
const readAltitude = () =>
  formatDistance(
    distance(focusedPosition(), simulation.cameraPosition) -
      BODIES[simulation.camera.focus].radiusKm,
  );
const readSunDistance = () => formatDistance(distance(focusedPosition(), simulation.positions.sun));
const readSunLightTime = () =>
  formatLightTime(distance(focusedPosition(), simulation.positions.sun));
const readEarthDistance = () =>
  formatDistance(distance(focusedPosition(), simulation.positions.earth));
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

function LiveValue({ term, read }: { term: string; read: () => string }) {
  const ref = useLiveText<HTMLElement>(read);
  return (
    <div>
      <dt>{term}</dt>
      <dd ref={ref} />
    </div>
  );
}

function Destinations() {
  const focus = useUiStore((s) => s.focus);
  const focusBody = useUiStore((s) => s.focusBody);
  return (
    <nav className="destinations" aria-label="Destinations">
      {BODY_IDS.map((id, i) => (
        <button
          key={id}
          type="button"
          aria-current={id === focus ? 'location' : undefined}
          onClick={() => focusBody(id)}
        >
          <kbd>{i + 1}</kbd>
          {BODIES[id].name}
        </button>
      ))}
    </nav>
  );
}

function BodyPanel({ id }: { id: BodyId }) {
  const body = BODIES[id];
  return (
    <section className="body-panel" aria-label={`${body.name} information`}>
      <h2>{body.name}</h2>
      <p>{body.classification}</p>
      <dl>
        <LiveValue term="Camera altitude" read={readAltitude} />
        {id !== 'sun' && <LiveValue term="Distance from Sun" read={readSunDistance} />}
        {id !== 'sun' && <LiveValue term="Sunlight travel time" read={readSunLightTime} />}
        {id === 'moon' && <LiveValue term="Distance from Earth" read={readEarthDistance} />}
        <div>
          <dt>Mean radius</dt>
          <dd>{body.radiusKm.toLocaleString('en-US', { maximumFractionDigits: 1 })} km</dd>
        </div>
      </dl>
    </section>
  );
}

function TimeControls() {
  const { paused, rateIndex, atTimeLimit, togglePause, stepRate, returnToNow } = useUiStore();
  const utcRef = useLiveText<HTMLParagraphElement>(readUtc);
  return (
    <section className="time" aria-label="Simulation time">
      <p className="utc" ref={utcRef} data-testid="utc" />
      <div className="time-buttons">
        <button
          type="button"
          onClick={() => stepRate(-1)}
          disabled={rateIndex === 0}
          aria-label="Slower"
        >
          −
        </button>
        <button type="button" className="pause" onClick={togglePause}>
          {paused ? 'Resume' : 'Pause'}
        </button>
        <button
          type="button"
          onClick={() => stepRate(1)}
          disabled={rateIndex === TIME_RATES.length - 1}
          aria-label="Faster"
        >
          +
        </button>
        <button type="button" onClick={returnToNow}>Now</button>
      </div>
      <p className="rate" role="status">
        {atTimeLimit
          ? 'Stopped: positions are only supported from 1950 to 2050'
          : `${TIME_RATES[rateIndex]?.label}${paused ? ', paused' : ''}`}
      </p>
    </section>
  );
}

function PerformanceReadout() {
  const ref = useLiveText<HTMLParagraphElement>(readPerformance);
  return <p className="performance" ref={ref} data-testid="performance" />;
}

export function Hud() {
  const focus = useUiStore((s) => s.focus);
  const showPerformance = useUiStore((s) => s.showPerformance);
  return (
    <div className="hud">
      <header>
        <h1>INFINITY</h1>
        <Destinations />
      </header>
      {/* Remounting per body refreshes the live values immediately. */}
      <BodyPanel key={focus} id={focus} />
      <TimeControls />
      <footer>
        {showPerformance && <PerformanceReadout />}
        <p>
          True scale. Approximate positions. Placeholder surfaces. Stars are decorative, not
          catalogued.
        </p>
        <p>Drag to orbit, scroll to zoom</p>
      </footer>
    </div>
  );
}
