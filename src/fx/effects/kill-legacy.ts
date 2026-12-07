// 처치 (before the effect studio): the old kill drawing, wrapped as an effect so the game can switch to a new one
// by the registry alone (src/fx/registry.ts). Exactly the calls and order of entities/enemies.ts before
// 2026-12-07: the falling picture, the pixelfx kill burst (or brush chips), a few sparks, a small shake.
import { present } from '../../core/presentation';
import type { FxDef } from '../types';

export const KILL_LEGACY: FxDef = {
  id: 'kill-legacy',
  title: '처치 (예전)',
  moment: 'kill',
  seeded: false,
  start(at, _p, env) {
    const e = at.foe!;
    present.wreck(e, 0.42);
    present.contactFX(e, true);
    if (e.rock || !present.pfxOn()) present.burst(e.x, e.y, e.rock ? '#b4a489' : at.color, e.rock ? 5 : 3, 110);
    env.shake(2.4);
    return null;
  },
};
