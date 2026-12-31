import { useEffect, useMemo, useRef, useState } from 'react';
import { eventsInYear } from '../engines/astronomy/events';
import { SUPPORTED_RANGE_MS } from '../engines/time/time';
import { simulation } from '../engines/universe/simulation';
import { useUiStore } from '../stores/uiStore';
import { formatCountdown } from '../utilities/format';

const FIRST_YEAR = new Date(SUPPORTED_RANGE_MS.min).getUTCFullYear();
/** The range ends at the first instant of its last year. */
const LAST_YEAR = new Date(SUPPORTED_RANGE_MS.max - 1).getUTCFullYear();
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function EventsPanel() {
  const [year, setYear] = useState(() =>
    Math.min(new Date(simulation.utcMs).getUTCFullYear(), LAST_YEAR),
  );
  const [showPhases, setShowPhases] = useState(false);
  // Countdowns are measured from the simulated date when the panel opened.
  const [openedAtMs] = useState(() => simulation.utcMs);
  const goToEvent = useUiStore((s) => s.goToEvent);
  const events = useMemo(() => eventsInYear(simulation.ephemeris, year), [year]);

  const visible = events.filter((e) => showPhases || e.kind !== 'moon-phase');
  const nextId = visible.find((e) => e.utcMs >= openedAtMs)?.id;
  const next = useRef<HTMLLIElement>(null);

  // Open the list at the next event instead of 1 January.
  useEffect(() => next.current?.scrollIntoView({ block: 'start' }), [year, showPhases]);

  return (
    <section aria-label="Astronomical events">
      <div className="year">
        <button
          type="button"
          aria-label="Previous year"
          disabled={year <= FIRST_YEAR}
          onClick={() => setYear(year - 1)}
        >
          −
        </button>
        <h2>{year}</h2>
        <button
          type="button"
          aria-label="Next year"
          disabled={year >= LAST_YEAR}
          onClick={() => setYear(year + 1)}
        >
          +
        </button>
        <label>
          <input
            type="checkbox"
            checked={showPhases}
            onChange={(e) => setShowPhases(e.target.checked)}
          />
          Moon phases
        </label>
      </div>
      <ol className="rows">
        {visible.map((event) => (
            <li key={event.id} ref={event.id === nextId ? next : undefined}>
              <button type="button" onClick={() => goToEvent(event)}>
                <span>{event.title}</span>
                <small>
                  {dateFormat.format(event.utcMs)} UTC, {formatCountdown(event.utcMs, openedAtMs)}
                </small>
                {event.detail && <small>{event.detail}</small>}
              </button>
            </li>
          ))}
      </ol>
      <p className="note">Calculated from JPL positions. Times are for Earth’s centre.</p>
    </section>
  );
}
