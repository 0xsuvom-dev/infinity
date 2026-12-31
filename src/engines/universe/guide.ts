/** What the first-minute guide asks for, in order. After these comes one closing hint. */
export const GUIDE_ACTIONS = ['turn', 'zoom', 'pick'] as const;
export type GuideAction = (typeof GUIDE_ACTIONS)[number];

/** Past the closing hint. */
export const GUIDE_DONE = GUIDE_ACTIONS.length + 1;

/** Moves on only when the player does what the current hint says. */
export const nextGuideStep = (step: number, action: GuideAction): number =>
  GUIDE_ACTIONS[step] === action ? step + 1 : step;

const KEY = 'infinity.guide';

/** Storage can be blocked. The guide then simply shows again next time. */
export function loadGuideStep(storage: Storage): number {
  try {
    return storage.getItem(KEY) === 'done' ? GUIDE_DONE : 0;
  } catch {
    return 0;
  }
}

export function storeGuideDone(storage: Storage): void {
  try {
    storage.setItem(KEY, 'done');
  } catch {
    // Nothing to do; see loadGuideStep.
  }
}
