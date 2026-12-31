import { parseView } from './viewLink';

export interface SavedView {
  id: string;
  name: string;
  /** A view link fragment, so saved views and shared links have one format. */
  link: string;
}

const KEY = 'infinity.savedViews.v1';
export const MAX_NAME_LENGTH = 60;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function isSavedView(value: unknown): value is SavedView {
  if (typeof value !== 'object' || value === null) return false;
  const { id, name, link } = value as Record<string, unknown>;
  return (
    typeof id === 'string' &&
    typeof name === 'string' &&
    typeof link === 'string' &&
    parseView(link) !== null
  );
}

/** Reads saved views, dropping any entry that is damaged. */
export function loadSavedViews(store: Store): SavedView[] {
  try {
    const value: unknown = JSON.parse(store.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter(isSavedView) : [];
  } catch {
    return [];
  }
}

/** Returns false if the browser refused, for example in private browsing or when full. */
export function storeSavedViews(store: Store, views: SavedView[]): boolean {
  try {
    store.setItem(KEY, JSON.stringify(views));
    return true;
  } catch {
    return false;
  }
}
