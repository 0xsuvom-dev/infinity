import { BODIES, BODY_IDS } from '../engines/astronomy/bodies';
import { labelElements } from '../engines/rendering/labelRegistry';
import { useUiStore } from '../stores/uiStore';

export function BodyLabels() {
  const focusBody = useUiStore((s) => s.focusBody);
  return (
    <div className="labels">
      {BODY_IDS.map((id) => (
        // The destination list offers the same action to keyboard and screen-reader users.
        <button
          key={id}
          type="button"
          className="label"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => focusBody(id)}
          ref={(element) => {
            if (!element) return;
            labelElements.set(id, element);
            return () => void labelElements.delete(id);
          }}
        >
          <span className="label-name">{BODIES[id].name}</span>
        </button>
      ))}
    </div>
  );
}
