import { useEffect, useRef, useState } from 'react';
import { distance } from '../engines/coordinates/vec3';
import { JOURNEY_STOPS, LAST_STOP, restingStop } from '../engines/universe/journey';
import { simulation } from '../engines/universe/simulation';
import { prefersReducedMotion, useUiStore } from '../stores/uiStore';
import { formatDistance } from '../utilities/format';
import { BodyLabels } from './BodyLabels';
import { useLiveText } from './useLiveText';

/** Texts are gone this far from their stop, so two never overlap. */
const FADE_STOPS = 0.42;
/** How far a text moves up per stop, in percent of the window's height. */
const RISE_VH = 35;
/** Quiet time after which scrolling counts as finished. Longer than the gaps in a swipe. */
const SETTLE_MS = 250;
/** Part of the sequence where names help to find small bodies, in stops. */
const NAMED = { from: 1.6, to: 4.8 };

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
  const playMissions = useUiStore((s) => s.playMissions);
  return (
    <>
      <div className="choices">
        <button type="button" className="primary" onClick={playMissions}>
          <span>Play</span>
          <small>Fly your own ship: race, dive and escape</small>
        </button>
        <button
          type="button"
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
 * The first thing a player sees: three choices over a live view of Earth. Scrolling down is
 * optional. It pulls the camera back through the real Solar System and ends at the same choices.
 */
export function StartScreen() {
  const page = useRef<HTMLDivElement>(null);
  const [stop, setStop] = useState(0);
  const [named, setNamed] = useState(false);
  const explore = useUiStore((s) => s.explore);
  const distanceText = useLiveText<HTMLParagraphElement>(readDistance);
  const moonDistance = useLiveText<HTMLSpanElement>(readMoonDistance);

  // The arrow keys, Space and Page Down scroll at once.
  useEffect(() => page.current?.focus({ preventScroll: true }), []);

  const scrollRange = (element: HTMLElement) => element.scrollHeight - element.clientHeight;

  const scrollToStop = (target: number) => {
    const element = page.current;
    element?.scrollTo({
      top: (scrollRange(element) * target) / LAST_STOP,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const touching = useRef(false);
  const forward = useRef(true);
  useEffect(() => () => clearTimeout(settle.current), []);

  const settleSoon = () => {
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const { goal } = simulation.journey;
      const target = restingStop(goal, forward.current);
      if (!touching.current && Math.abs(target - goal) > 0.005) scrollToStop(target);
    }, SETTLE_MS);
  };

  const follow = () => {
    const element = page.current;
    if (!element) return;
    const { journey } = simulation;
    const goal = (element.scrollTop / scrollRange(element)) * LAST_STOP;
    if (goal !== journey.goal) forward.current = goal > journey.goal;
    journey.goal = goal;
    settleSoon();
  };

  // Texts follow the camera, not the scroll position, so each one matches its view.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = requestAnimationFrame(update);
      const { progress } = simulation.journey;
      setStop(Math.round(progress));
      setNamed(progress > NAMED.from && progress < NAMED.to);
      page.current?.querySelectorAll('section').forEach((section, index) => {
        const away = progress - index;
        const opacity = Math.min(Math.max(1.6 * (1 - Math.abs(away) / FADE_STOPS), 0), 1);
        section.style.opacity = String(opacity);
        section.style.translate = prefersReducedMotion() ? '' : `0 ${-away * RISE_VH}vh`;
        // Buttons that cannot be seen must not be reached with Tab or a click.
        section.style.visibility = opacity === 0 ? 'hidden' : '';
      });
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, []);

  const between = stop > 0 && stop < LAST_STOP;
  return (
    <>
      {named && <div inert><BodyLabels /></div>}
      <div
        className="start"
        role="region"
        aria-label="Start"
        tabIndex={0}
        ref={page}
        onScroll={follow}
        onTouchStart={() => { touching.current = true; }}
        onTouchEnd={() => {
          touching.current = false;
          settleSoon();
        }}
        data-stop={JOURNEY_STOPS[stop]}
      >
        <div className="stage">
          <section>
            <h1>INFINITY</h1>
            <p>The real Solar System, at its true size.</p>
            <Choices />
            <button type="button" className="more" onClick={() => scrollToStop(1)}>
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
            <p>This is Saturn, the last stop. Now choose where to go.</p>
            <Choices />
          </section>
        </div>
      </div>
      <div className="start-bar" data-shown={between}>
        <p ref={distanceText} />
        {between && <button type="button" onClick={explore}>Skip to the game</button>}
      </div>
    </>
  );
}
