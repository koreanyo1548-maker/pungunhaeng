// 골드 and items each frame (systems/loop.ts): pulled in by the 자석, lying on the field (원근) or popping and falling
// (탑뷰), and taken when the hero comes close. (Split from systems/loop.ts, 2026-12-04.)
import { G } from '../core/context';
import { W } from '../core/dom';
import { clamp } from '../core/math';
import type { Pickup } from '../core/state-types';
import { heroR, perspectiveView } from '../core/view';
import { BASELINE } from '../data/baseline';
import { PICKUP_FALL, PICKUP_REACH, collect, isCoinLike } from '../entities/pickups';
import { magnetReach } from './hero-effects';

/** A coin caught by the 자석 (BASELINE.magnet): a hop away from the hero when caught (with some of its own speed),
 *  then steered in, keeping its speed so it curves in; the pull is half at the edge of the reach and full at the hero, the sideways speed fades.
 *  `p.pull` marks a caught coin (it stays caught). */
function magnetPull(p: Pickup, dx: number, dy: number, dist: number, reach: number, dt: number) {
  const m = BASELINE.magnet,
    ux = dx / Math.max(1, dist),
    uy = dy / Math.max(1, dist);
  if (p.pull === undefined) {
    p.pull = 0;
    p.vx = p.vx * m.keep - ux * m.kick;
    p.vy = p.vy * m.keep - uy * m.kick;
  }
  const pull = m.accel * (0.5 + 0.5 * clamp(1 - dist / reach, 0, 1));
  p.vx += ux * pull * dt;
  p.vy += uy * pull * dt;
  // the sideways part fades, so it curves in instead of circling
  const along = p.vx * ux + p.vy * uy,
    fade = Math.exp(-dt * m.side);
  p.vx = ux * along + (p.vx - ux * along) * fade;
  p.vy = uy * along + (p.vy - uy * along) * fade;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > m.max) {
    p.vx *= m.max / speed;
    p.vy *= m.max / speed;
  }
  // close enough to reach the hero this step: it lands on the hero (taken below)
  if (along > 0 && along * dt >= dist) {
    p.x = G.player.x;
    p.y = G.player.y;
    return;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}
export function updatePickups(dt: number): void {
  for (const p of G.pickups) {
    p.life -= dt;
    // no magnet by default (not in 무아지경 either): only the 자석 item pulls 엽전 in, from BASELINE.magnet.graze × the
    // 스침 거리 (items are not pulled). Otherwise a pickup pops up from the kill and falls (entities/pickups.ts) and has
    // to be caught.
    const dx = G.player.x - p.x,
      dy = G.player.y - p.y,
      dist = Math.hypot(dx, dy),
      reach = magnetReach();
    if (reach > 0 && isCoinLike(p.kind) && (p.pull !== undefined || dist < reach)) {
      magnetPull(p, dx, dy, dist, reach, dt);
    } else {
      p.pull = undefined;
      if (perspectiveView) {
        // 원근 (2026-12-02, the user's call "A"): it lies on the floor where it fell and comes with the floor, as the
        // floor's joints do (its pop is drawn as a hop, render/perspective.ts); it is not thrown up nor does it fall
        p.vy = 0;
        p.y += G.scrollStep;
      } else {
        // an item hangs at the top of its pop (BASELINE.itemHang) before it falls
        if (p.hang > 0 && p.vy >= 0) {
          p.hang -= dt;
          p.vy = 0;
        } else p.vy = Math.min(PICKUP_FALL.max, p.vy + PICKUP_FALL.gravity * dt);
        p.y += p.vy * dt;
      }
      // it stays on the screen: the top stops the rise, the sides throw it back
      if (p.y < 30 && p.vy < 0) {
        p.y = 30;
        p.vy = 0;
      }
      p.x += p.vx * dt;
      if (p.x < 18 || p.x > W - 18) {
        p.x = clamp(p.x, 18, W - 18);
        p.vx = -p.vx * 0.6;
      }
      p.vx *= Math.exp(-dt * 1.2);
    }
    const take = heroR(isCoinLike(p.kind) ? PICKUP_REACH.coin : PICKUP_REACH.item);
    if (dist < take || Math.hypot(G.player.x - p.x, G.player.y - p.y) < take) collect(p);
  }
}
