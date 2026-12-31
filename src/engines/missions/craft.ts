import { isBodyId, type BodyId } from '../astronomy/bodies';

export const CRAFT_ID = 'voyager-2';
export type CraftId = typeof CRAFT_ID;
/** Anything the camera can look at. */
export type FocusId = BodyId | CraftId;

export const isFocusId = (value: unknown): value is FocusId =>
  value === CRAFT_ID || isBodyId(value);

/** Half the span the camera keeps in view, about that of the antenna and the inner booms. */
export const CRAFT_RADIUS_KM = 0.004;
