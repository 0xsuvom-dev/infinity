import { BODY_IDS } from '../engines/astronomy/bodies';
import { CRAFT_ID, type FocusId } from '../engines/missions/craft';
import { nameOf } from '../engines/missions/voyager2';
import { labelElements } from '../engines/rendering/labels';
import { useUiStore } from '../stores/uiStore';

export function BodyLabels() {
  const focusBody = useUiStore((s) => s.focusBody);
  const hasMission = useUiStore((s) => s.mission === 'ready');
  const ids: readonly FocusId[] = hasMission ? [...BODY_IDS, CRAFT_ID] : BODY_IDS;
  return (
    <div className="labels">
      {ids.map((id) => (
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
          <span className="label-name">{nameOf(id)}</span>
        </button>
      ))}
    </div>
  );
}
