// How the rules ask for a scene change (2026-12-04, docs/archive/refactor-audit.md 5단계: D — the rules depend on this port,
// not on the scenes). app/scene-flow.ts, which alone decides the order of a run's scenes, fills it in when it
// loads (main.ts loads it first, with the presentation port).

export type Scene = 'title' | 'hero' | 'stage' | 'resonance' | 'result';
export interface SceneFlow {
  /** enter a scene; `arg` is scene-specific: whether the result is a victory */
  go(scene: Scene, arg?: unknown): void;
  /** a scene reports that it finished; the flow decides what comes next */
  done(scene: Scene, outcome?: unknown): void;
}
const nothing = () => {};
export const sceneFlow: SceneFlow = { go: nothing, done: nothing };
export function installSceneFlow(f: SceneFlow) {
  Object.assign(sceneFlow, f);
}
