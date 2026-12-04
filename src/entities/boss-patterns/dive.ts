import type { Boss } from '../../core/state-types';
import { G } from '../../core/context';
import { boom } from '../../core/audio';
import { H, reduced } from '../../core/dom';
import { enemyR, heroR } from '../../core/view';
import { paintFX, ring } from '../../render/fx';
import { region } from '../../systems/flow';
import { atPlane, enemyFace, planeRules, touches } from '../../systems/plane';
import { damagePlayer } from '../player';
import type { BossPatternDef } from './types';
import { FAR_Y, REST_Y } from './shared';

/** The charge: the boss lines up with where the hero was, then runs down the field at 920 px/s; touching the hero
 *  hurts. 원근: from far away it runs on till it is out past the hero and comes back from far away. */
export const DIVE: BossPatternDef = {
  warn: 1.4,
  aiming: (e, dt) => {
    e.x += (e.targetX - e.x) * (1 - Math.exp(-dt * 6));
  },
  attackTime: e => (planeRules ? (H + 140 - e.y) / 920 : 0.82),
  start: e => {
    e.cast = 0.4;
    paintFX(1, e.x, e.y, 180, 0.4, 1.5);
    boom();
    ring(e.x, e.y, region().color, 20, 90, 0.4);
  },
  attacking: (e, dt) => {
    if (e.trailClock <= 0 && !reduced) {
      e.trailClock = 0.07;
      G.bossTrails.push({ type: e.type, x: e.x, y: e.y, size: e.size, pose: 2, life: 0.28, total: 0.28 });
    }
    const prevY = e.y;
    e.y += dt * 920;
    // (원근: the charge is judged as the boss crosses the hero's face, as any enemy, systems/plane.ts)
    if (
      planeRules
        ? atPlane(prevY, e.y) && touches(e.x, enemyFace(e))
        : Math.abs(G.player.x - e.x) < enemyR(e) + heroR(10) && Math.abs(G.player.y - e.y) < enemyR(e) + heroR(12)
    )
      damagePlayer();
  },
  end: e => {
    e.action = 'return';
    e.timer = 1.1;
    e.y = FAR_Y;
    e.x = 240;
    G.hazards = [];
    // it comes back from far away: a burst of dust where it rises (drawn faded in, render/renderer.ts)
    ring(240, REST_Y - 30, region().color, 14, 160, 0.6);
    paintFX(6, 240, REST_Y - 30, 260, 0.6, 0, 0, 0.6);
  },
};
