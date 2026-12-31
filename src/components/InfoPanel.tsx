import { BODIES, type BodyId } from '../engines/astronomy/bodies';
import { distance, length } from '../engines/coordinates/vec3';
import { simulation } from '../engines/universe/simulation';
import { useUiStore } from '../stores/uiStore';
import {
  formatDistance,
  formatLightTime,
  formatMass,
  formatPeriod,
  formatRatio,
} from '../utilities/format';
import { APPEARANCE } from './appearance';
import { LiveValue } from './LiveValue';

const focused = () => simulation.states[simulation.camera.focus];
const readAltitude = () => {
  const { camera, display, cameraPosition } = simulation;
  return formatDistance(
    distance(display.positions[camera.focus], cameraPosition) - display.radii[camera.focus],
  );
};
const readSunDistance = () => formatDistance(length(focused().position));
const readSunLightTime = () => formatLightTime(length(focused().position));
const readEarthDistance = () =>
  formatDistance(distance(focused().position, simulation.states.earth.position));
const readSpeed = () => `${length(focused().velocity).toFixed(2)} km/s`;

const DIAGRAM_RADIUS = 34;

/** Two discs drawn to the same scale. */
function EarthComparison({ id }: { id: BodyId }) {
  const ratio = BODIES[id].radiusKm / BODIES.earth.radiusKm;
  const bodyRadius = DIAGRAM_RADIUS * Math.min(1, ratio);
  const earthRadius = DIAGRAM_RADIUS * Math.min(1, 1 / ratio);
  const { name, massKg, color } = BODIES[id];
  return (
    <figure className="comparison">
      <svg viewBox="0 0 160 72" aria-hidden="true">
        <circle cx={DIAGRAM_RADIUS + 2} cy="36" r={bodyRadius} fill={color} />
        <circle
          cx={DIAGRAM_RADIUS * 3 + 14}
          cy="36"
          r={Math.max(earthRadius, 0.4)}
          fill={BODIES.earth.color}
        />
      </svg>
      <figcaption>
        {name} (left) and Earth to scale: {formatRatio(ratio)} × the radius,{' '}
        {formatRatio(massKg / BODIES.earth.massKg)} × the mass
        {earthRadius < 1 && '. Earth is too small to see at this size.'}
      </figcaption>
    </figure>
  );
}

export function InfoPanel({ id }: { id: BodyId }) {
  const map = useUiStore((s) => s.map);
  const body = BODIES[id];
  return (
    <section aria-label={`${body.name} information`}>
      <h2>{body.name}</h2>
      <p>{body.classification}</p>
      <dl>
        {!map && <LiveValue term="Camera altitude" read={readAltitude} />}
        {id !== 'sun' && <LiveValue term="Distance from Sun" read={readSunDistance} />}
        {id !== 'sun' && <LiveValue term="Sunlight travel time" read={readSunLightTime} />}
        {id !== 'earth' && <LiveValue term="Distance from Earth" read={readEarthDistance} />}
        {id !== 'sun' && <LiveValue term="Speed around Sun" read={readSpeed} />}
        <div>
          <dt>Mean radius</dt>
          <dd>{body.radiusKm.toLocaleString('en-US', { maximumFractionDigits: 1 })} km</dd>
        </div>
        <div>
          <dt>Mass</dt>
          <dd>{formatMass(body.massKg)}</dd>
        </div>
        {body.orbitalPeriodDays !== undefined && (
          <div>
            <dt>Orbital period</dt>
            <dd>{formatPeriod(body.orbitalPeriodDays)}</dd>
          </div>
        )}
        <div>
          <dt>Rotation</dt>
          <dd>
            {formatPeriod(body.rotationPeriodDays)}
            {body.rotationPeriodDays < 0 && ', retrograde'}
          </dd>
        </div>
        <div>
          <dt>Temperature</dt>
          <dd>{body.temperature}</dd>
        </div>
        <div>
          <dt>Atmosphere</dt>
          <dd>{body.atmosphere}</dd>
        </div>
      </dl>
      <h3>What you see</h3>
      <p className="note">{APPEARANCE[id]}</p>
      {id !== 'earth' && <EarthComparison id={id} />}
    </section>
  );
}
