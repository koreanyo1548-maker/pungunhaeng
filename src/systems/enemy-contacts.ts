// Enemies each frame (app/loop.ts): the boss's own cycle, the 정예 적's path, rows coming down, and what happens
// when one reaches the hero: a touch hurts, passing close is a 스침 (원근: at the hero's face, systems/plane.ts; 탑뷰:
// the old boxes). (Split from app/loop.ts, 2026-12-04.)
import { run, runHero } from '../core/run';
import { region } from './stage-info';
import { G } from '../core/context';
import { H } from '../core/dom';
import { liveBoss } from '../core/state-types';
import { BASELINE } from '../data/baseline';
import { updateBoss } from '../entities/boss';
import { kill, resolveRow } from '../entities/enemies';
import { damagePlayer } from '../entities/player';
import { grazeEnemy } from './combat';
import { moveElite } from './elite';
import { descentFactor } from './ladder';
import { viewRules } from './view-rules';
import { eliteGun, flyFormation, raidOn } from './raid';
import { moveSwarm } from './rift';

export function updateEnemies(dt: number): boolean {
  const descent = region().gentleRows ? BASELINE.s1Descent : BASELINE.descent,
    // 필살기 타임 스톱: every enemy and the boss stand still (they can still be hit, and touched)
    frozen = run().timeStop > 0;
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
    // the 정예 적 keeps its own path (각성 does not cut it down)
    if (e.elite) {
      if (!moveElite(e, dt)) return false;
      // 요격전: it fires fans of shots at the hero (systems/raid.ts)
      if (raidOn()) eliteGun(e, dt);
      continue;
    }
    if (!frozen) {
      const speed = descent * descentFactor() * (run().hyper > 0 ? BASELINE.hyper.descent : 1);
      // 요격전: along its formation at the rows' speed, and its shot (systems/raid.ts)
      if (e.swarm) moveSwarm(e, dt);
      // 균열: in its wave's formation (systems/rift.ts)
      else if (e.fly) flyFormation(e, dt, speed);
      else {
        e.y += dt * speed;
        if (region().rowSway) e.x = e.baseX + Math.sin(run().stageTime * 1.1 + e.row) * 10;
      }
    }
    if (run().hyper > 0 && e.y > runHero().y - 220) {
      kill(e, true);
      continue;
    }
    // reaching the hero: a touch hurts, passing close is a 스침 (each view's rule: systems/view-rules.ts)
    const contact = viewRules.enemyContact(e, prevY);
    if (contact === 'touch') {
      damagePlayer();
      if (G.mode !== 'play') return false;
      e.dead = true;
      resolveRow(e, true);
      continue;
    }
    if (contact === 'graze') {
      e.grazed = true;
      grazeEnemy(e);
      if (G.mode !== 'play') return false;
    }
    if (e.y > H + 60) {
      e.dead = true;
      resolveRow(e, true);
    }
  }
  return true;
}
