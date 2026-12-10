import { MORNA_POSE, MORNA_TYPE } from '../../data/stages';
import { present } from '../../core/presentation';
import type { Boss } from '../../core/state-types';
import { G } from '../../core/context';
import { boom } from '../../core/audio';
import { reduced } from '../../core/dom';
import { region } from '../../systems/stage-info';
import { viewRules } from '../../systems/view-rules';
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
  attackTime: e => viewRules.chargeTime(e.y),
  start: e => {
    e.cast = 0.4;
    present.paintFX(1, e.x, e.y, 180, 0.4, 1.5);
    boom();
    present.ring(e.x, e.y, region().color, 20, 90, 0.4);
  },
  attacking: (e, dt) => {
    if (e.trailClock <= 0 && !reduced) {
      e.trailClock = 0.07;
      present.bossTrail({
        type: e.type,
        x: e.x,
        y: e.y,
        size: e.size,
        pose: e.type === MORNA_TYPE ? MORNA_POSE.dive : 2,
        life: 0.28,
      });
    }
    const prevY = e.y;
    e.y += dt * 920;
    // (원근: judged as the boss crosses the hero's face, as any enemy; systems/view-rules.ts)
    if (viewRules.bodyHits(e, prevY)) damagePlayer();
  },
  end: e => {
    e.action = 'return';
    e.timer = 1.1;
    e.y = FAR_Y;
    e.x = 240;
    G.hazards = [];
    // it comes back from far away: a burst of dust where it rises (drawn faded in, render/renderer.ts)
    present.ring(240, REST_Y - 30, region().color, 14, 160, 0.6);
    present.paintFX(6, 240, REST_Y - 30, 260, 0.6, 0, 0, 0.6);
  },
};
