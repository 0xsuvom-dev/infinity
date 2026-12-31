import { useUiStore } from '../stores/uiStore';

const STEPS = [
  { title: 'Drag to look around', detail: 'The arrow keys work too.' },
  { title: 'Scroll to zoom in and out', detail: 'Or press + and −.' },
  { title: 'Pick a planet below', detail: 'You will fly straight there.' },
  {
    title: 'That is all you need',
    detail: 'The Voyager 2 tour, eclipses and time travel are in the menu, top right.',
  },
] as const;

/** Hints for the first minute. Each one goes away when the player does what it says. */
export function Guide() {
  const step = useUiStore((s) => s.guideStep);
  const endGuide = useUiStore((s) => s.endGuide);
  const hint = STEPS[step];
  if (!hint) return null;
  const last = step === STEPS.length - 1;
  return (
    <section className="guide" aria-label="Guide">
      <div key={step} role="status">
        <p>{hint.title}</p>
        <small>{hint.detail}</small>
      </div>
      <button type="button" onClick={endGuide}>{last ? 'Got it' : 'Skip'}</button>
    </section>
  );
}
