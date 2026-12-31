import { useState } from 'react';
import { SUPPORTED_RANGE_MS } from '../engines/time/time';
import { simulation } from '../engines/universe/simulation';
import { TIME_RATES, useUiStore } from '../stores/uiStore';
import { formatUtc } from '../utilities/format';
import { useLiveText } from './useLiveText';

const readUtc = () => formatUtc(simulation.utcMs);
const toInputValue = (utcMs: number) => new Date(utcMs).toISOString().slice(0, 16);

function DateForm({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState(() => toInputValue(simulation.utcMs));
  const goToDate = useUiStore((s) => s.goToDate);
  return (
    <form
      className="date-form"
      onSubmit={(e) => {
        e.preventDefault();
        // The field has no time zone; it is labelled and read as UTC.
        const utcMs = Date.parse(`${value}Z`);
        if (Number.isNaN(utcMs)) return;
        goToDate(utcMs);
        onClose();
      }}
    >
      <label>
        Date and time (UTC)
        <input
          type="datetime-local"
          required
          autoFocus
          min={toInputValue(SUPPORTED_RANGE_MS.min)}
          max={toInputValue(SUPPORTED_RANGE_MS.max)}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            onClose();
          }}
        />
      </label>
      <button type="submit">Go</button>
      <button type="button" onClick={onClose}>Cancel</button>
    </form>
  );
}

export function TimeControls() {
  const [editing, setEditing] = useState(false);
  const paused = useUiStore((s) => s.paused);
  const rateIndex = useUiStore((s) => s.rateIndex);
  const atTimeLimit = useUiStore((s) => s.atTimeLimit);
  const touring = useUiStore((s) => s.tour !== null);
  const togglePause = useUiStore((s) => s.togglePause);
  const stepRate = useUiStore((s) => s.stepRate);
  const returnToNow = useUiStore((s) => s.returnToNow);
  const utcRef = useLiveText<HTMLParagraphElement>(readUtc);
  return (
    <section className="time" aria-label="Time">
      <p className="utc" ref={utcRef} data-testid="utc" />
      {editing ? (
        <DateForm onClose={() => setEditing(false)} />
      ) : (
        <div className="buttons">
          <button
            type="button"
            onClick={() => stepRate(-1)}
            disabled={rateIndex === 0 && !touring}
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
          <button type="button" onClick={returnToNow}>Back to now</button>
          <button type="button" onClick={() => setEditing(true)}>Pick a date</button>
        </div>
      )}
      <p className="rate" role="status">
        {atTimeLimit
          ? 'Stopped: this game only covers 1950 to 2050'
          : `${touring ? 'Tour speed: slows down near planets' : TIME_RATES[rateIndex]?.label}${paused ? ', paused' : ''}`}
      </p>
    </section>
  );
}
