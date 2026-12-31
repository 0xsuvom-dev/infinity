import { PRESET_NAMES, PRESETS, presetOf } from '../engines/rendering/quality';
import { useUiStore } from '../stores/uiStore';

const RESOLUTION = [
  { value: 1, label: '1×' },
  { value: 1.5, label: '1.5×' },
  { value: 2, label: '2×' },
  { value: 3, label: '3×' },
];
const MAP_DETAIL = [
  { value: 2048, label: '2K' },
  { value: 4096, label: '4K' },
];
const ATMOSPHERE = [
  { value: 0, label: 'Off' },
  { value: 6, label: 'Low' },
  { value: 10, label: 'Medium' },
  { value: 16, label: 'High' },
  { value: 32, label: 'Ultra' },
];

interface ChoiceProps<T extends number> {
  label: string;
  value: T;
  options: readonly { value: number; label: string }[];
  onChange: (value: T) => void;
}

function Choice<T extends number>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <label className="setting">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value) as T)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function GraphicsPanel() {
  const quality = useUiStore((s) => s.quality);
  const setQuality = useUiStore((s) => s.setQuality);
  const preset = presetOf(quality);
  return (
    <section aria-label="Picture quality">
      <h2>Picture quality</h2>
      <p>{preset ? 'Choose a preset, or change one setting.' : 'Custom settings.'}</p>
      <div className="presets">
        {PRESET_NAMES.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={preset === name}
            onClick={() => setQuality(PRESETS[name])}
          >
            {name[0]?.toUpperCase()}
            {name.slice(1)}
          </button>
        ))}
      </div>
      <Choice
        label="Resolution limit"
        value={quality.pixelRatio}
        options={RESOLUTION}
        onChange={(pixelRatio) => setQuality({ ...quality, pixelRatio })}
      />
      <Choice
        label="Map detail"
        value={quality.textureWidth}
        options={MAP_DETAIL}
        onChange={(textureWidth) => setQuality({ ...quality, textureWidth })}
      />
      <Choice
        label="Atmosphere"
        value={quality.atmosphereSteps}
        options={ATMOSPHERE}
        onChange={(atmosphereSteps) => setQuality({ ...quality, atmosphereSteps })}
      />
      <label className="setting">
        <span>Glare around the Sun</span>
        <input
          type="checkbox"
          checked={quality.bloom}
          onChange={(e) => setQuality({ ...quality, bloom: e.target.checked })}
        />
      </label>
      <p className="note">
        Resolution never exceeds your display. Press P to see the frame rate. Kept in this browser
        only.
      </p>
    </section>
  );
}
