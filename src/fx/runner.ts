// Plays effects (presentation only): the game asks for a moment (core/presentation.ts `moment`), the registry says
// which effect and 안, the runner starts it and draws it every frame at its place in the field. The effect studio
// can put another effect or numbers on a moment (`setOverride`) without touching the registry.
import { G } from '../core/context';
import { ctx } from '../core/dom';
import { fxRandom } from '../core/rng';
import { atWorld } from '../render/perspective';
import { FX_EFFECTS } from './effects';
import { variantParams } from './presets';
import { FX_REGISTRY } from './registry';
import type { FxAt, FxEnv, FxInstance, FxMoment, FxParams } from './types';

let live: FxInstance[] = [];
const overrides: Partial<Record<FxMoment, { effect: string; params: FxParams }>> = {};
const env: FxEnv = {
  shake: amount => {
    G.shake = Math.max(G.shake, amount);
  },
};

/** the effect studio: play this effect with these numbers at a moment instead of the registry's (null: back) */
export function setOverride(moment: FxMoment, pick: { effect: string; params: FxParams } | null) {
  if (pick) overrides[moment] = pick;
  else delete overrides[moment];
}
/** a game moment happened here */
export function playMoment(moment: FxMoment, at: Omit<FxAt, 'seed'>) {
  const chosen = FX_REGISTRY[moment],
    pick = overrides[moment] ?? { effect: chosen.effect, params: variantParams(chosen.effect, chosen.variant) },
    def = FX_EFFECTS[pick.effect];
  if (!def) return;
  // (an old wrapped effect takes no random number, so the game draws exactly as before)
  const seed = def.seeded ? Math.floor(fxRandom() * 2147483647) : 0,
    inst = def.start({ ...at, seed }, pick.params, env);
  if (inst) live.push(inst);
}
export function updateEffects(dt: number) {
  if (live.length) live = live.filter(f => f.update(dt));
}
export function drawEffects() {
  // (atWorld draws at the thing's own logical place, scaled for its depth: the effect draws around 0, 0 there)
  for (const f of live)
    atWorld(f.x, f.y, () => {
      ctx.save();
      ctx.translate(f.x, f.y);
      f.draw(ctx);
      ctx.restore();
    });
}
export function clearEffects() {
  live = [];
}
