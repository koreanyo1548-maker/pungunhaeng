import type { Pic } from './image';
import { createRunTransient } from './run-state';
import type { RunState, Player } from './state-types';
export const G = {
  mode: 'loading',
  last: 0,
  /** current scene of the run flow (app/scene-flow.ts) */
  scene: 'title',
  scroll: 0,
  /** how far the floor moved this step (logical px): 엽전 and items lying on it move with it (원근, app/loop.ts) */
  scrollStep: 0,
  state: undefined as RunState | undefined,
  player: undefined as Player | undefined,
  /** each enemy type's first frame, and its white flash */
  sprite: [] as Pic[],
  whiteSprite: [] as Pic[],
  /** each enemy type's poses (core/assets.ts), and their white flashes */
  enemyFrames: [] as Pic[][],
  enemyWhites: [] as Pic[][],
  /** painted effect rows, four frames each */
  fxFrames: [] as Pic[][],
  bg: undefined as Pic | undefined,
  keys: new Set<string>(),
  /** the drag in progress: where it started and the hero's target then */
  pointer: null as { id: number; x: number; y: number; start: number; startY: number } | null,
  loaded: false,
  muted: false,
  audio: undefined as AudioContext | undefined,
  mix: undefined as GainNode | undefined,
  /** a stage banner (ui/hud.ts announce) */
  banner: null as { top: string; title: string; sub: string; color: string; life: number; total: number } | null,
  sceneLog: undefined as string[] | undefined,
  skyEnemyFrames: [] as any[],
  skyEnemyWhites: [] as any[],
  ...createRunTransient(),
};
