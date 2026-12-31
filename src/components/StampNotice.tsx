import { useEffect } from 'react';
import { stampById, stampCount, STAMPS } from '../engines/universe/passport';
import { useUiStore } from '../stores/uiStore';
import { StampArt } from './StampArt';

const SHOWN_MS = 4500;

/** Announces new stamps. Stamps earned together share one notice, so none arrives late. */
export function StampNotice() {
  const ids = useUiStore((s) => s.newStamps);
  const passport = useUiStore((s) => s.passport);
  const dismiss = useUiStore((s) => s.dismissStamps);
  useEffect(() => {
    if (ids.length === 0) return;
    const timer = setTimeout(dismiss, SHOWN_MS);
    return () => clearTimeout(timer);
  }, [ids, dismiss]);
  const stamps = ids.flatMap((id) => stampById(id) ?? []);
  const count = stampCount(passport);
  return (
    <div role="status">
      {stamps.length > 0 && (
        <div className="stamp-notice">
          {stamps.map((stamp) => (
            <StampArt key={stamp.id} stamp={stamp} seenMs={passport[stamp.id]?.seenMs} />
          ))}
          <div>
            <p>
              New {stamps.length === 1 ? 'stamp' : 'stamps'}: {stamps.map((s) => s.name).join(', ')}
            </p>
            <small>
              {count === STAMPS.length
                ? 'Your passport is full!'
                : `${count} of ${STAMPS.length} in your passport`}
            </small>
          </div>
        </div>
      )}
    </div>
  );
}
