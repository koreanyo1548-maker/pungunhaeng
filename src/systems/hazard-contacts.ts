// 운석, boss orbs and bullets each frame (app/loop.ts): their warning counts down, they move, and reaching the hero
// they hurt or are a 스침 (원근: at the hero's face, systems/plane.ts; 탑뷰: by distance). (Split from app/loop.ts,
// 2026-12-04.)
import { run } from '../core/run';
import { present } from '../core/presentation';
import { G } from '../core/context';
import { HAZARD_KINDS } from '../data/hazard-kinds';
import { damagePlayer } from '../entities/player';
import { graze } from './combat';
import { descentFactor } from './ladder';
import { viewRules } from './view-rules';

export function updateHazards(dt: number): boolean {
  // 필살기 타임 스톱: 운석 and their warnings stand still too
  const frozen = run().timeStop > 0;
  for (const h of G.hazards) {
    if (h.warn > 0) {
      if (!frozen) h.warn -= dt;
      continue;
    }
    const prevY = h.y;
    if (!frozen) {
      // 운석 fall faster as the rows do (the same factor; their warning stays the same)
      h.y += h.vy * dt * (HAZARD_KINDS[h.kind].withDescent ? descentFactor() : 1);
      h.x += (h.vx || 0) * dt;
    }
    // reaching the hero: a touch hurts, passing close is a 스침 (each view's rule: systems/view-rules.ts)
    const contact = viewRules.hazardContact(h, prevY);
    if (contact === 'graze') {
      graze(h);
      if (G.mode !== 'play') return false;
    } else if (contact === 'touch') {
      damagePlayer();
      if (G.mode !== 'play') return false;
      h.dead = true;
      if (!present.pfx('hurt', h.x, h.y)) {
        present.impact(h.x, h.y, '#ffbc7a', 40);
        present.burst(h.x, h.y, '#ffbc7a', 15, 180);
      }
    }
  }
  return true;
}
