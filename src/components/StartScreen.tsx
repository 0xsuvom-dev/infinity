import { useEffect, useRef, useState } from 'react';
import { distance } from '../engines/coordinates/vec3';
import { JOURNEY_STOPS, LAST_STOP } from '../engines/universe/journey';
import { simulation } from '../engines/universe/simulation';
import { prefersReducedMotion, useUiStore } from '../stores/uiStore';
import { formatDistance } from '../utilities/format';
import { BodyLabels } from './BodyLabels';
import { useLiveText } from './useLiveText';

/** Texts are gone this far from their stop, so two never overlap. */
const FADE_STOPS = 0.42;
/** Stops between the first and last views, where names help to find small bodies. */
const NAMED = { first: 2, last: 4 };

const readDistance = () =>
  `You are ${formatDistance(
    Math.round(distance(simulation.cameraPosition, simulation.states.earth.position) / 100) * 100,
  )} from Earth`;

const readMoonDistance = () =>
  formatDistance(distance(simulation.states.moon.position, simulation.states.earth.position));

function Choices() {
  const mission = useUiStore((s) => s.mission);
  const explore = useUiStore((s) => s.explore);
  const playTour = useUiStore((s) => s.playTour);
  return (
    <>
      <div className="choices">
        <button
          type="button"
          className="primary"
          disabled={mission === 'loading'}
          onClick={() => void playTour()}
        >
          <span>{mission === 'loading' ? 'Getting ready' : 'Fly with Voyager 2'}</span>
          <small>A 5-minute tour past four giant planets</small>
        </button>
        <button type="button" onClick={explore}>
          <span>Explore freely</span>
          <small>Pick any planet and look around</small>
        </button>
      </div>
      {mission === 'failed' && (
        <p role="alert">The tour could not be loaded. Check your connection and try again.</p>
      )}
    </>
  );
}

/**
 * The first thing a player sees: two choices over a live view of Earth. Scrolling down is
 * optional. It pulls the camera back through the real Solar System and ends at the same choices.
 */
export function StartScreen() {
  const page = useRef<HTMLDivElement>(null);
  const [stop, setStop] = useState(0);
  const explore = useUiStore((s) => s.explore);
  const distanceText = useLiveText<HTMLParagraphElement>(readDistance);
  const moonDistance = useLiveText<HTMLSpanElement>(readMoonDistance);

  // The arrow keys, Space and Page Down scroll at once.
  useEffect(() => page.current?.focus({ preventScroll: true }), []);

  const sectionsOf = (element: HTMLElement) => Array.from(element.querySelectorAll('section'));

  const follow = () => {
    const element = page.current;
    if (!element) return;
    const progress = (element.scrollTop / (element.scrollHeight - element.clientHeight)) * LAST_STOP;
    simulation.journey.goal = progress;
    setStop(Math.round(progress));
    sectionsOf(element).forEach((section, index) => {
      const away = Math.abs(progress - index) / FADE_STOPS;
      section.style.opacity = String(Math.min(Math.max(1.6 * (1 - away), 0), 1));
    });
  };

  const goToNext = () => {
    const next = page.current && sectionsOf(page.current)[1];
    next?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  const between = stop > 0 && stop < LAST_STOP;
  return (
    <>
      {stop >= NAMED.first && stop <= NAMED.last && (
        <div inert><BodyLabels /></div>
      )}
      <div
        className="start"
        role="region"
        aria-label="Start"
        tabIndex={0}
        ref={page}
        onScroll={follow}
        data-stop={JOURNEY_STOPS[stop]}
      >
        <section>
          <h1>INFINITY</h1>
          <p>The real Solar System, at its true size.</p>
          <Choices />
          <button type="button" className="more" onClick={goToNext}>
            Or scroll down to see how big it is
          </button>
        </section>
        <section>
          <h2>This is Earth right now</h2>
          <p>Day and night are where they are at this moment.</p>
        </section>
        <section>
          <h2>The Moon is this far away</h2>
          <p><span ref={moonDistance} /> today. Nothing here is moved closer to fit.</p>
        </section>
        <section>
          <h2>Sunlight needs 8 minutes to reach Earth</h2>
          <p>The lines are the paths of the planets around the Sun.</p>
        </section>
        <section>
          <h2>To Neptune it needs 4 hours</h2>
          <p>From here the planets are too small to see, so names mark them. The stars behind are only decoration.</p>
        </section>
        <section>
          <h2>You can go to all of it</h2>
          <p>This is Saturn, as sunlight falls on it now.</p>
          <Choices />
        </section>
      </div>
      <div className="start-bar" data-shown={between}>
        <p ref={distanceText} />
        {between && <button type="button" onClick={explore}>Skip to the game</button>}
      </div>
    </>
  );
}
