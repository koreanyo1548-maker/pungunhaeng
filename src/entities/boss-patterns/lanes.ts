import type { Boss } from '../../core/state-types';
import { G } from '../../core/context';
import { W } from '../../core/dom';
import { clamp } from '../../core/math';
import { region } from '../../systems/flow';
import { planeRules } from '../../systems/plane';
import type { BossPatternDef } from './types';
import { bulletSpeed, bulletY, lockSafeLane, orb, orbSpeed, rowAround, throwY } from './shared';

/** how far a wall's gap moves from one wall to the next (px; walls come 0.5 s apart) */
const GAP_SHIFT = 120;
/** the first wall's gap: beside the hero's lane when the warning starts (the same lane rule as the top view) */
export const firstGap = (e: Boss) => clamp(48 + e.safeLane * 96, 80, W - 80);

/** 원근: a solid wall (glows meeting, no room between bodies) straight down with a gap; every other wall has it
 *  GAP_SHIFT toward the middle (layered walls). The first gap is shown during the warning. */
function orbVolley(e: Boss) {
  const gap = e.gapX! + (e.volley % 2 ? (e.gapX! < W / 2 ? GAP_SHIFT : -GAP_SHIFT) : 0);
  for (const x of rowAround(gap, 64)) orb(x, throwY(e), 0, orbSpeed() * 0.9);
}
/** 탑뷰: three bullets down every lane but the safe one */
function bulletVolley(e: Boss) {
  const speed = bulletSpeed(),
    originY = bulletY(e);
  for (let lane = 0; lane < 5; lane++) {
    if (lane === e.safeLane) continue;
    for (const offset of [-22, 0, 22])
      G.hazards.push({
        kind: 'bullet',
        x: 48 + lane * 96 + offset,
        y: originY,
        vx: 0,
        vy: speed + 75,
        r: 10,
        warn: 0,
        color: region().color,
      });
  }
}

export const LANES: BossPatternDef = {
  warn: 1.4,
  // The safe lane locks when the warning starts, never tracks during the attack.
  lock: e => {
    e.safeLane = lockSafeLane(e);
    e.gapX = firstGap(e);
  },
  attackTime: () => 1.5,
  volley: e => (planeRules ? orbVolley(e) : bulletVolley(e)),
  cadence: () => 0.5,
};
