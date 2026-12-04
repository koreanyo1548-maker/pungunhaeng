// Enemies each frame (systems/loop.ts): the boss's own cycle, the 정예 적's path, rows coming down, and what happens
// when one reaches the hero: a touch hurts, passing close is a 스침 (원근: at the hero's face, systems/plane.ts; 탑뷰:
// the old boxes). (Split from systems/loop.ts, 2026-12-04.)
import { G } from '../core/context';
import { H } from '../core/dom';
import { liveBoss } from '../core/state-types';
import { enemyR, heroR } from '../core/view';
import { BASELINE } from '../data/baseline';
import { TUNE } from '../data/tune';
import { updateBoss } from '../entities/boss';
import { kill, resolveRow } from '../entities/enemies';
import { damagePlayer } from '../entities/player';
import { grazeEnemy } from './combat';
import { moveElite } from './elite';
import { grazeReach } from './hero-effects';
import { descentFactor } from './ladder';
import { atPlane, brushes, enemyFace, planeRules, touches } from './plane';

export function updateEnemies(dt: number): boolean {
  const descent = G.state.stage === 1 ? BASELINE.s1Descent : BASELINE.descent,
    // 필살기 타임 스톱: every enemy and the boss stand still (they can still be hit, and touched)
    frozen = G.state.timeStop > 0;
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.hit = Math.max(0, e.hit - dt);
    e.recoil = Math.max(0, (e.recoil || 0) - dt);
    if (frozen && (e.boss || e.elite)) continue;
    const prevY = e.y;
    if (liveBoss(e)) {
      updateBoss(e, dt);
      if (G.mode !== 'play') return false;
      continue;
    }
    // the 정예 적 keeps its own path (무아지경 does not cut it down)
    if (e.elite) {
      if (!moveElite(e, dt)) return false;
      continue;
    }
    if (!frozen) {
      e.y += dt * descent * descentFactor() * (G.state.hyper > 0 ? BASELINE.hyper.descent : 1);
      if (G.state.stage >= 3) e.x = e.baseX + Math.sin(G.state.stageTime * 1.1 + e.row) * 10;
    }
    if (G.state.hyper > 0 && e.y > G.player.y - 220) {
      kill(e, true);
      continue;
    }
    // 원근 (systems/plane.ts): judged as it crosses the hero's face, its body touching or its edge passing beside
    if (planeRules) {
      if (G.player.hp > 0 && atPlane(prevY, e.y)) {
        const f = enemyFace(e);
        if (touches(e.x, f)) {
          damagePlayer();
          if (G.mode !== 'play') return false;
          e.dead = true;
          resolveRow(e, true);
          continue;
        }
        if (!e.grazed && brushes(e.x, f, grazeReach())) {
          e.grazed = true;
          grazeEnemy(e);
          if (G.mode !== 'play') return false;
        }
      }
      if (e.y > H + 60) {
        e.dead = true;
        resolveRow(e, true);
      }
      continue;
    }
    // 스침: an enemy passing close beside the player (not touching) counts once. Between two enemies of a row
    // both count, so slipping through a gap is two.
    if (
      !e.grazed &&
      G.player.hp > 0 &&
      Math.abs(e.y - G.player.y) < enemyR(e) + heroR(12) &&
      Math.abs(e.x - G.player.x) >= enemyR(e) + heroR(10) &&
      Math.abs(e.x - G.player.x) < enemyR(e) + heroR(10) + heroR(TUNE.grazeRadius * grazeReach() * 1.15)
    ) {
      e.grazed = true;
      grazeEnemy(e);
      if (G.mode !== 'play') return false;
    }
    if (Math.abs(e.x - G.player.x) < enemyR(e) + heroR(10) && Math.abs(e.y - G.player.y) < enemyR(e) + heroR(12)) {
      damagePlayer();
      if (G.mode !== 'play') return false;
      e.dead = true;
      resolveRow(e, true);
    } else if (e.y > H + 60) {
      e.dead = true;
      resolveRow(e, true);
    }
  }
  return true;
}
