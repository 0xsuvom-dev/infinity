import type { BodyId } from '../astronomy/bodies';

/** DOM labels positioned by the render loop without re-rendering React. */
export const labelElements = new Map<BodyId, HTMLElement>();
