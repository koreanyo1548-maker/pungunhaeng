// 운석, boss orbs and bullets each frame (systems/loop.ts): their warning counts down, they move, and reaching the hero
// they hurt or are a 스침 (원근: at the hero's face, systems/plane.ts; 탑뷰: by distance). (Split from systems/loop.ts,
// 2026-12-04.)
import { G } from '../core/context';
import { heroR } from '../core/view';
import { HAZARD_KINDS } from '../data/hazard-kinds';
import { TUNE } from '../data/tune';
import { damagePlayer } from '../entities/player';
import { burst, impact } from '../render/fx';
import { pfx } from '../render/pfx';
import { graze } from './combat';
import { grazeReach } from './hero-effects';
import { descentFactor } from './ladder';
import { atPlane, brushes, hazardFace, planeRules, touches } from './plane';

export function updateHazards(dt: number): boolean {
  const grazeR = heroR(TUNE.grazeRadius * grazeReach()),
    body = heroR(10),
    // 필살기 타임 스톱: 운석 and their warnings stand still too
    frozen = G.state.timeStop > 0;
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
    // 원근 (systems/plane.ts): a 운석 or a boss orb is a face judged as it crosses the hero's face
    if (planeRules) {
      if (h.dead || G.player.hp <= 0 || !atPlane(prevY, h.y)) continue;
      const f = hazardFace(h);
      if (touches(h.x, f)) {
        damagePlayer();
        if (G.mode !== 'play') return false;
        h.dead = true;
        if (!pfx('hurt', h.x, h.y)) {
          impact(h.x, h.y, '#ffbc7a', 40);
          burst(h.x, h.y, '#ffbc7a', 15, 180);
        }
      } else if (!h.grazed && brushes(h.x, f, grazeReach())) {
        graze(h);
        if (G.mode !== 'play') return false;
      }
      continue;
    }
    const d = Math.hypot(h.x - G.player.x, h.y - G.player.y);
    if (!h.grazed && !h.dead && d >= h.r + body && d < h.r + body + grazeR && G.player.hp > 0) {
      graze(h);
      if (G.mode !== 'play') return false;
    }
    if (!h.dead && d < h.r + body) {
      damagePlayer();
      if (G.mode !== 'play') return false;
      h.dead = true;
      if (!pfx('hurt', h.x, h.y)) {
        impact(h.x, h.y, '#ffbc7a', 40);
        burst(h.x, h.y, '#ffbc7a', 15, 180);
      }
    }
  }
  return true;
}
