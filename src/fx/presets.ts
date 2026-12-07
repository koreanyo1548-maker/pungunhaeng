// Every effect's numbers (presets/<id>.json): what each number is and the 안 made with them.
import type { FxParams, FxPresetFile } from './types';

const files = import.meta.glob<FxPresetFile>('./presets/*.json', { eager: true, import: 'default' });
export const FX_PRESETS: Record<string, FxPresetFile> = Object.fromEntries(
  Object.entries(files).map(([path, f]) => [path.replace(/^.*\/(.+)\.json$/, '$1'), f]),
);
/** an 안's numbers, on top of every number's default */
export function variantParams(effect: string, variant: string): FxParams {
  const file = FX_PRESETS[effect];
  if (!file) return {};
  const base = Object.fromEntries(Object.entries(file.params).map(([k, s]) => [k, s.default]));
  return { ...base, ...(file.variants[variant] ?? {}) };
}
