import { useEffect } from 'react';
import { stampsInView, type StampId } from '../engines/universe/passport';
import { simulation } from '../engines/universe/simulation';
import { useUiStore } from '../stores/uiStore';

const CHECK_MS = 400;
/** Something must stay in view for about a second, so passing by does not count. */
const CHECKS_NEEDED = 3;

/** Watches the view and stamps the passport. */
export function usePassport(): void {
  useEffect(() => {
    const seen = new Map<StampId, number>();
    const timer = setInterval(() => {
      const { screen, award } = useUiStore.getState();
      if (screen !== 'explore' || document.hidden) return;
      const inView = stampsInView(simulation);
      for (const id of seen.keys()) if (!inView.includes(id)) seen.delete(id);
      for (const id of inView) seen.set(id, (seen.get(id) ?? 0) + 1);
      award(inView.filter((id) => (seen.get(id) ?? 0) >= CHECKS_NEEDED));
    }, CHECK_MS);
    return () => clearInterval(timer);
  }, []);
}
