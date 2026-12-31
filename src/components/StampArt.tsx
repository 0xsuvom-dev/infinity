import { BODIES } from '../engines/astronomy/bodies';
import { CRAFT_ID } from '../engines/missions/craft';
import { STAMPS, type Stamp } from '../engines/universe/passport';

const CYAN = '#7fd6e8';

/** What the stamp shows, inside a circle of radius 27 around the middle. */
function Picture({ stamp, ink }: { stamp: Stamp; ink: string }) {
  const { id, body } = stamp;
  if (id === 'tour') {
    return (
      <g fill="none" stroke={ink} strokeWidth="2">
        <path d="M-24 14 Q-10 -20 24 -14" />
        {[[-24, 14], [-13, -4], [4, -14], [24, -14]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="3.5" fill={ink} />
        ))}
      </g>
    );
  }
  if (body === CRAFT_ID) {
    return (
      <g stroke={ink} strokeWidth="2" fill="none">
        <path d="M-15 -14 Q0 6 15 -14 Z" fill={ink} />
        <path d="M0 -4 V6 M-26 8 H24 M-8 8 L-18 20 M0 -14 V-22" />
        <rect x="-7" y="4" width="14" height="8" fill={ink} />
      </g>
    );
  }
  if (id === 'whole-system') {
    return (
      <g fill="none" stroke={ink} strokeWidth="1.5">
        <circle r="4" fill={ink} />
        {[10, 17, 25].map((r) => <ellipse key={r} rx={r} ry={r * 0.6} />)}
      </g>
    );
  }
  const disc = <circle r="17" fill={ink} />;
  switch (id) {
    case 'solar-eclipse':
      return <>{<circle r="20" fill={ink} />}<circle r="16.5" fill="#050607" /></>;
    case 'lunar-eclipse':
      return <><circle r="17" fill="#c4553b" /><path d="M0 -17 A17 17 0 0 1 0 17 A24 24 0 0 0 0 -17" fill={ink} /></>;
    case 'transit':
      return <><circle r="21" fill={BODIES.sun.color} /><circle cx="6" cy="-5" r="3.5" fill="#050607" /></>;
    case 'flare':
      return <>{disc}<path d="M13 -11 Q32 -26 19 -2" fill="none" stroke="#f2b65a" strokeWidth="4" /></>;
    case 'city-lights':
      return (
        <>
          <circle r="17" fill="#0c1a2c" stroke={ink} />
          {[[-7, -5], [-3, -7], [4, -4], [8, 3], [-5, 5], [1, 7], [-10, 2]].map(([x, y]) => (
            <circle key={`${x}`} cx={x} cy={y} r="1.4" fill="#f2b65a" />
          ))}
        </>
      );
    default:
      return (
        <>
          {disc}
          {body === 'saturn' && (
            <ellipse rx="27" ry="7" fill="none" stroke={ink} strokeWidth="3" transform="rotate(-14)" />
          )}
          {id.startsWith('flyby-') && (
            <path d="M-26 20 Q6 14 26 -20" fill="none" stroke={CYAN} strokeWidth="2.5" />
          )}
        </>
      );
  }
}

/** A round rubber stamp. Without a date it is an empty place on the page. */
export function StampArt({ stamp, seenMs }: { stamp: Stamp; seenMs: number | undefined }) {
  const ink = stamp.body === CRAFT_ID ? CYAN : BODIES[stamp.body].color;
  if (seenMs === undefined) {
    return (
      <svg className="stamp" viewBox="-50 -50 100 100" aria-hidden="true">
        <circle r="42" fill="none" stroke="#4a555b" strokeWidth="1.5" strokeDasharray="4 5" />
        <text y="8" textAnchor="middle" fontSize="24" style={{ fill: '#4a555b' }}>?</text>
      </svg>
    );
  }
  // Each stamp is pressed at its own angle, always the same one.
  const tilt = ((STAMPS.indexOf(stamp) * 37) % 25) - 12;
  const date = new Date(seenMs).toLocaleDateString('en-GB', {
    day: '2-digit', month: '2-digit', year: '2-digit',
  });
  return (
    <svg className="stamp" viewBox="-50 -50 100 100" aria-hidden="true">
      <g transform={`rotate(${tilt})`} style={{ color: ink }}>
        <circle r="46" fill="none" stroke={ink} strokeWidth="2.5" />
        <circle r="41.5" fill="none" stroke={ink} strokeWidth="1" />
        <g transform="translate(0 -8)"><Picture stamp={stamp} ink={ink} /></g>
        <text y="32" textAnchor="middle" fontSize="12">{date}</text>
      </g>
    </svg>
  );
}
