import { useLiveText } from './useLiveText';

/** One row of a definition list whose value follows the simulation. */
export function LiveValue({ term, read }: { term: string; read: () => string }) {
  const ref = useLiveText<HTMLElement>(read);
  return (
    <div>
      <dt>{term}</dt>
      <dd ref={ref} />
    </div>
  );
}
