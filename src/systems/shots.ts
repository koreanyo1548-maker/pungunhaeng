// The hero's shots each frame (app/loop.ts): they fly (homing ones steer), and meet enemies (원근: only at the
// enemy's own depth, systems/plane.ts) or erase a hazard. (Split from app/loop.ts, 2026-12-04.)
import { runHero } from '../core/run';
import type { Shot } from '../core/state-types';
import { present } from '../core/presentation';
import { G } from '../core/context';
import { tone } from '../core/audio';
import { emit } from '../core/events';
import { clamp } from '../core/math';
import { bossR, enemyR, heroR } from '../core/view';
import { TUNE } from '../data/tune';
import { hitEnemy, nearestEnemy } from '../entities/enemies';
import { viewRules } from './view-rules';

export function updateShots(dt: number): void {
  for (const s of G.shots) {
    s.prevY = s.y;
    if (s.homing) {
      const t = nearestEnemy(s.x, s.y);
      if (t) s.vx += clamp((t.x - s.x) * 7 - s.vx, -1400, 1400) * dt;
    }
    s.y -= dt * (s.vy ?? 900);
    s.x += s.vx * dt;
    if (s.erase && eraseHazard(s)) continue;
    for (const e of G.enemies) {
      if (e.dead || (e.boss && ['enter', 'return'].includes(e.action)) || s.hits?.has(e)) continue;
      // (hits follow what is drawn: core/view.ts)
      const r = (e.boss ? bossR(58) : enemyR(e)) + heroR(s.w || 0),
        // (원근: a shot meets an enemy only around the enemy's own depth, systems/plane.ts)
        deep = viewRules.shotDepth(r);
      if (Math.abs(s.x - e.x) < r && s.prevY >= e.y - deep && s.y <= e.y + deep) {
        hitEnemy(e, s.damage, s.skill);
        // a basic shot landing inside the 근접 ×3 line (대지 분쇄)
        if (s.basic && runHero().y - e.y < TUNE.nearDy) emit('nearHit', { e });
        if (s.pierce) {
          (s.hits ??= new Set()).add(e);
          continue;
        }
        if (s.pierceLeft > 0) {
          // 목청완: the shot goes through this many enemies before it stops
          s.pierceLeft--;
          (s.hits ??= new Set()).add(e);
          continue;
        }
        s.dead = true;
        present.burst(s.x, Math.min(s.prevY, e.y + r), '#fff3c2', 3, 100);
        if (G.time - G.lastHitSound > 0.09) {
          tone(e.rank >= 2 ? 380 : 260, 0.035, 'square', 0.025, 120);
          G.lastHitSound = G.time;
        }
        break;
      }
    }
  }
}

/** A shot that erases hazards (은침 ★5) removes the first one it touches and is spent. */
function eraseHazard(s: Shot): boolean {
  for (const h of G.hazards) {
    if (h.dead || h.warn > 0) continue;
    if (Math.abs(h.x - s.x) < h.r + heroR(8) && Math.abs(h.y - s.y) < h.r + heroR(14)) {
      h.dead = true;
      s.dead = true;
      present.burst(h.x, h.y, s.color || '#7fe6cf', 5, 90);
      return true;
    }
  }
  return false;
}
