/** Graphics settings. Each one changes real rendering cost; see docs/PERFORMANCE.md. */
export interface Quality {
  /** Largest number of rendered pixels per CSS pixel, along each axis. */
  pixelRatio: number;
  /** Width of the surface maps. */
  textureWidth: 2048 | 4096;
  bloom: boolean;
  /** Samples along each ray through an atmosphere. 0 turns atmospheres off. */
  atmosphereSteps: number;
}

export const PRESETS = {
  low: { pixelRatio: 1, textureWidth: 2048, bloom: false, atmosphereSteps: 6 },
  medium: { pixelRatio: 1.5, textureWidth: 2048, bloom: true, atmosphereSteps: 10 },
  high: { pixelRatio: 2, textureWidth: 4096, bloom: true, atmosphereSteps: 16 },
  ultra: { pixelRatio: 3, textureWidth: 4096, bloom: true, atmosphereSteps: 32 },
} as const satisfies Record<string, Quality>;

export type PresetName = keyof typeof PRESETS;
export const PRESET_NAMES = Object.keys(PRESETS) as PresetName[];
export const DEFAULT_PRESET: PresetName = 'high';

const KEY = 'infinity.quality.v1';
const FIELDS = Object.keys(PRESETS.high) as (keyof Quality)[];

/** The preset these settings equal, or undefined when they are custom. */
export const presetOf = (quality: Quality): PresetName | undefined =>
  PRESET_NAMES.find((name) => FIELDS.every((field) => PRESETS[name][field] === quality[field]));

const isOneOfPresets = (field: keyof Quality, value: unknown): boolean =>
  PRESET_NAMES.some((name) => PRESETS[name][field] === value);

export function loadQuality(store: Pick<Storage, 'getItem'>): Quality {
  try {
    const value = JSON.parse(store.getItem(KEY) ?? 'null') as Quality | null;
    const valid =
      value !== null &&
      typeof value.bloom === 'boolean' &&
      (value.atmosphereSteps === 0 || isOneOfPresets('atmosphereSteps', value.atmosphereSteps)) &&
      isOneOfPresets('pixelRatio', value.pixelRatio) &&
      isOneOfPresets('textureWidth', value.textureWidth);
    if (valid) {
      const { pixelRatio, textureWidth, bloom, atmosphereSteps } = value;
      return { pixelRatio, textureWidth, bloom, atmosphereSteps };
    }
  } catch {
    // Damaged or blocked storage falls back to the default.
  }
  return PRESETS[DEFAULT_PRESET];
}

export function storeQuality(store: Pick<Storage, 'setItem'>, quality: Quality): void {
  try {
    store.setItem(KEY, JSON.stringify(quality));
  } catch {
    // The setting still applies to this visit.
  }
}
