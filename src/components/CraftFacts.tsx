import { BODIES } from '../engines/astronomy/bodies';
import { distance, length } from '../engines/coordinates/vec3';
import { VOYAGER_2 } from '../engines/missions/voyager2';
import models from '../engines/rendering/data/models.json';
import { simulation } from '../engines/universe/simulation';
import { useUiStore } from '../stores/uiStore';
import { formatDistance, formatLightTime } from '../utilities/format';
import { LiveValue } from './LiveValue';

const fromEarth = () => {
  const { craft, states } = simulation;
  return craft && distance(craft.position, states.earth.position);
};
const readEarthDistance = () => formatDistance(fromEarth() ?? 0);
const readSignalTime = () => formatLightTime(fromEarth() ?? 0);
const readSunDistance = () =>
  simulation.craft ? formatDistance(length(simulation.craft.position)) : '';
const readSpeed = () =>
  simulation.craft ? `${length(simulation.craft.velocity).toFixed(2)} km/s` : '';
const readEncounter = () => {
  const { trajectory, jdTdb } = simulation;
  const segment = trajectory?.segmentAt(jdTdb);
  if (!trajectory || !segment || segment.center === 'sun') return 'Between planets';
  const { position } = trajectory.relative(segment, jdTdb);
  return `${formatDistance(length(position))} from centre of ${BODIES[segment.center].name}`;
};

/** Live values and dimensions of the spacecraft, with what the picture is based on. */
export function CraftFacts() {
  const viewMission = useUiStore((s) => s.viewMission);
  return (
    <section aria-label={`${VOYAGER_2.name} information`}>
      <h2>{VOYAGER_2.name}</h2>
      <dl>
        <LiveValue term="Position" read={readEncounter} />
        <LiveValue term="Distance from Earth" read={readEarthDistance} />
        <LiveValue term="Its radio signal takes" read={readSignalTime} />
        <LiveValue term="Distance from Sun" read={readSunDistance} />
        <LiveValue term="Speed around the Sun" read={readSpeed} />
      </dl>
      <div className="buttons">
        <button type="button" onClick={() => viewMission('planet')}>By a planet</button>
        <button type="button" onClick={() => viewMission('journey')}>Whole path</button>
      </div>
      <details>
        <summary>Details</summary>
        <dl>
          <div>
            <dt>Type</dt>
            <dd>{VOYAGER_2.classification}</dd>
          </div>
          <div>
            <dt>Mass at launch</dt>
            <dd>{VOYAGER_2.launchMassKg} kg</dd>
          </div>
          <div>
            <dt>Antenna</dt>
            <dd>{VOYAGER_2.antennaMetres} m across</dd>
          </div>
          <div>
            <dt>Power at launch</dt>
            <dd>{VOYAGER_2.powerAtLaunchWatts} W</dd>
          </div>
        </dl>
        <h3>How real is this picture?</h3>
        <p className="note">
          This is NASA’s own 3D model. How the foil, paint and metal shine, and what they reflect, is
          our approximation. The antenna points at Earth; the roll around that line is arbitrary.
        </p>
        <p className="note">
          <a href={VOYAGER_2.source} target="_blank" rel="noreferrer">Spacecraft data: NASA NSSDCA</a>{' '}
          <a href={models.voyager.source} target="_blank" rel="noreferrer">3D model: NASA</a>
        </p>
      </details>
    </section>
  );
}

