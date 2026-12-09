// 연출 (docs/fx-studio-plan.md): one effect = one script with the same promise. The game and the effect studio
// (src/fx-studio, `npm run fx`) run the same scripts; what an effect looks like is tuned by its numbers only
// (src/fx/presets/<effect>.json), never by editing it per try. Effects only draw: they never change the game.
import type { Foe } from '../core/state-types';

/** the game moments an effect can be set to (src/fx/registry.ts) */
export type FxMoment = 'kill' | 'eliteKill';

/** one tunable number of an effect (the studio shows it as a slider) */
export interface FxParamSpec {
  label: string;
  min: number;
  max: number;
  step?: number;
  default: number;
}
export type FxParams = Record<string, number>;

/** where and on what an effect plays: a place in the field (logical px), the thing's drawn width, its colour */
export interface FxAt {
  x: number;
  y: number;
  /** the width the thing is drawn at (its face, logical px) */
  size: number;
  color: string;
  /** for an effect's own random choices (the same seed draws the same) */
  seed: number;
  /** the enemy it happened to, for effects that wrap the old drawing */
  foe?: Foe;
}
export interface FxEnv {
  /** shake the screen (presentation only) */
  shake(amount: number): void;
}
/** a playing effect, drawn at (x, y) in the field at that depth's scale (render/perspective.ts atWorld) */
export interface FxInstance {
  x: number;
  y: number;
  /** false when it is over */
  update(dt: number): boolean;
  /** draws around (x, y) in logical px */
  draw(c: CanvasRenderingContext2D): void;
}
export interface FxDef {
  id: string;
  title: string;
  moment: FxMoment;
  /** it makes its own random choices from `at.seed` (an old wrapped effect takes none) */
  seeded: boolean;
  /** starts it; null when it only hands work to the old drawing */
  start(at: FxAt, p: FxParams, env: FxEnv): FxInstance | null;
}
/** an effect's numbers: what each one is, and the 안 (variants) made with them */
export interface FxPresetFile {
  params: Record<string, FxParamSpec>;
  variants: Record<string, FxParams>;
}
