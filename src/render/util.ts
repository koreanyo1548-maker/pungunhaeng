import type { Foe } from '../core/state-types';
import { G } from '../core/context';
import { ctx } from '../core/dom';

export function enemyFrameIndex(e: Foe) {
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
