import type { Foe } from '../core/state-types';
import { G } from '../core/context';
import { ctx } from '../core/dom';

import { MORNA_POSE, MORNA_TYPE } from '../data/stages';

export function enemyFrameIndex(e: Foe) {
  if (e.boss && e.type === MORNA_TYPE) {
    if (e.action === 'attack') {
      if (e.pattern === 'dive') return MORNA_POSE.dive;
      return e.pattern === 'rockfall' ? MORNA_POSE.toll : MORNA_POSE.strike;
    }
    if (e.action === 'telegraph' && e.pattern !== 'rockfall') return MORNA_POSE.toll;
    return MORNA_POSE.idle;
  }
  return e.boss
    ? e.action === 'telegraph'
      ? 1
      : e.action === 'attack'
        ? 2
        : 0
    : Math.floor(G.time * 7 + (e.phase || 0)) % 2;
}
export function roundRect(x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
