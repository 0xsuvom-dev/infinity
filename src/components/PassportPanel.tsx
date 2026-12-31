import { useState } from 'react';
import { STAMP_PAGES, stampCount, STAMPS, type Stamp } from '../engines/universe/passport';
import { useUiStore } from '../stores/uiStore';
import { formatDay } from '../utilities/format';
import { StampArt } from './StampArt';

function StampDetail({ stamp }: { stamp: Stamp }) {
  const visa = useUiStore((s) => s.passport[stamp.id]);
  const goToStamp = useUiStore((s) => s.goToStamp);
  return (
    <div className="stamp-detail" role="status">
      <h3>{stamp.name}</h3>
      <p>
        {visa
          ? `You saw this on ${formatDay(visa.seenMs)}. The date in the game was ${formatDay(visa.simulatedMs)}.`
          : stamp.hint}
      </p>
      {stamp.shortcut ? (
        <div className="buttons">
          <button type="button" className="primary" onClick={() => void goToStamp(stamp.id)}>
            {visa ? 'Go again' : 'Take me there'}
          </button>
        </div>
      ) : (
        !visa && <p>This one you have to find yourself.</p>
      )}
    </div>
  );
}

/** The player's record of what they have seen. */
export function PassportPanel() {
  const passport = useUiStore((s) => s.passport);
  const saved = useUiStore((s) => s.passportSaved);
  const [selected, setSelected] = useState<Stamp>();
  const count = stampCount(passport);
  return (
    <section aria-label="Passport">
      <h2>Your passport</h2>
      <p>
        {count === STAMPS.length
          ? 'Full! You have seen everything there is to see here so far.'
          : `${count} of ${STAMPS.length} stamps. Pick an empty one to find out how to get it.`}
      </p>
      {!saved && <p className="scale-warning">This browser does not allow saving, so stamps are lost when you close the page.</p>}
      {selected && <StampDetail stamp={selected} />}
      {STAMP_PAGES.map((page) => (
        <div key={page.title}>
          <h3>{page.title}</h3>
          <ul className="stamp-page">
            {page.stamps.map((stamp) => {
              const visa = passport[stamp.id];
              return (
                <li key={stamp.id}>
                  <button
                    type="button"
                    className={visa ? undefined : 'empty'}
                    aria-label={`${stamp.name}, ${visa ? 'stamped' : 'not stamped yet'}`}
                    aria-pressed={selected === stamp}
                    onClick={() => setSelected(stamp)}
                  >
                    <StampArt stamp={stamp} seenMs={visa?.seenMs} />
                    {stamp.name}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <p className="note">
        Stamps are for what you have seen from the camera, not for landings. They are kept in this
        browser only and are lost if you clear its data.
      </p>
    </section>
  );
}
