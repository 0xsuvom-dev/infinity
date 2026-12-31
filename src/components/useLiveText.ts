import { useEffect, useRef, type RefObject } from 'react';

const REFRESH_MS = 100;

/** Writes changing simulation values to the DOM at 10 Hz without re-rendering React. */
export function useLiveText<T extends HTMLElement>(read: () => string): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const update = () => {
      if (ref.current) ref.current.textContent = read();
    };
    update();
    const timer = setInterval(update, REFRESH_MS);
    return () => clearInterval(timer);
  }, [read]);
  return ref;
}
