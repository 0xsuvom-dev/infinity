import { LAST_SPOT_MS, solarCoverage, type Flare } from '../engines/astronomy/solarActivity';
import { simulation } from '../engines/universe/simulation';
import { useUiStore } from '../stores/uiStore';
import { LiveValue } from './LiveValue';
import { useLiveText } from './useLiveText';

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  hour: '2-digit',
  minute: '2-digit',
});

const NO_RECORD = 'No record';

const readGroups = () => {
  if (!simulation.solar || solarCoverage(simulation.utcMs) === 'none') return NO_RECORD;
  return String(simulation.solar.groupsAt(simulation.utcMs).length);
};
const describe = (flare: Flare) =>
  `${flare.size}, peak ${timeFormat.format(flare.peakMs)} UTC${flare.place ? '' : ', place not recorded'}`;
const readFlare = () => {
  if (!simulation.solar || solarCoverage(simulation.utcMs) !== 'complete') return NO_RECORD;
  const [flare] = simulation.solar.flaresAt(simulation.utcMs);
  return flare ? describe(flare) : 'No strong flare now';
};
const readCoverage = () => {
  switch (solarCoverage(simulation.utcMs)) {
    case 'none':
      return `The record ends on ${dateFormat.format(LAST_SPOT_MS)}. Spots and flares cannot be predicted, so none are drawn.`;
    case 'no-flares':
      return 'Spots are from daily observations. Satellites began recording flares in September 1975.';
    case 'complete':
      return 'Spots and flares are from daily observations of the side that faced Earth.';
  }
};

/** Sunspots and flares on the simulated date. */
export function SolarPanel() {
  const status = useUiStore((s) => s.solarStatus);
  const goToFlare = useUiStore((s) => s.goToFlare);
  const coverage = useLiveText<HTMLParagraphElement>(readCoverage);
  return (
    <>
      <h3>Spots and flares</h3>
      {status === 'loading' && <p className="note">Loading sunspot and flare records</p>}
      {status === 'failed' && (
        <p className="note">
          The sunspot and flare records could not be loaded. Reload the page to try again.
        </p>
      )}
      {status === 'ready' && (
        <>
          <dl>
            <LiveValue term="Sunspot groups" read={readGroups} />
            <LiveValue term="Flare" read={readFlare} />
          </dl>
          <div className="buttons">
            <button type="button" onClick={() => goToFlare(-1)}>Previous big flare</button>
            <button type="button" onClick={() => goToFlare(1)}>Next big flare</button>
          </div>
          <p className="note" ref={coverage} />
        </>
      )}
    </>
  );
}
