import { createRunTransient } from './run-state';
import type { RunState, Player } from './state-types';
export const G = {
  mode: 'loading',
  last: 0,
  /** current scene of the run flow (systems/scene-flow.ts) */
  scene: 'title',
  scroll: 0,
  /** how far the floor moved this step (logical px): 엽전 and items lying on it move with it (원근, systems/loop.ts) */
  scrollStep: 0,
  state: undefined as RunState | undefined,
  player: undefined as Player | undefined,
  sprite: [],
  whiteSprite: [],
  enemyFrames: [],
  enemyWhites: [],
  fxFrames: [],
  bg: undefined,
  keys: new Set(),
  pointer: null,
  loaded: false,
  muted: false,
  audio: undefined,
  mix: undefined,
  banner: null,
  coinPic: '',
  sceneLog: undefined as string[] | undefined,
  skyEnemyFrames: [] as any[],
  skyEnemyWhites: [] as any[],
  ...createRunTransient(),
};
