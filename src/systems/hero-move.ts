// The hero's own step each frame (systems/loop.ts): moving toward where it is steered (keys, drag), its lean, and the
// basic attack on its clock. (Split from systems/loop.ts, 2026-12-04, docs/refactor-audit.md 2단계.)
import { G } from '../core/context';
import { W } from '../core/dom';
import { clamp } from '../core/math';
import { BASELINE } from '../data/baseline';
import { TUNE } from '../data/tune';
import { shoot, updateMartialMotion } from '../entities/player';
import { factor } from './factors';
import { skyStage } from './flow';

export function updatePlayer(dt: number): number {
  if (G.keys.has('ArrowLeft') || G.keys.has('a')) G.player.target -= dt * 510;
  if (G.keys.has('ArrowRight') || G.keys.has('d')) G.player.target += dt * 510;
  G.player.target = clamp(G.player.target, 24, W - 24);
  if (TUNE.freeFlight && skyStage()) {
    if (G.keys.has('ArrowUp') || G.keys.has('w')) G.player.targetY -= dt * 430;
    if (G.keys.has('ArrowDown') || G.keys.has('s')) G.player.targetY += dt * 430;
    G.player.targetY = clamp(G.player.targetY, TUNE.skyMinY, TUNE.skyMaxY);
    G.player.y += (G.player.targetY - G.player.y) * (1 - Math.exp(-dt * 20));
  }
  const old = G.player.x;
  G.player.x += (G.player.target - G.player.x) * (1 - Math.exp(-dt * 24));
  G.player.tilt += (clamp((G.player.x - old) * 0.025, -0.24, 0.24) - G.player.tilt) * (1 - Math.exp(-dt * 12));
  G.player.fire -= dt;
  if (G.player.fire <= 0 && ['flight', 'boss'].includes(G.state.phase)) {
    shoot();
    G.player.fire += BASELINE.fireInterval * (1 - factor('fireRatePct'));
  } else if (G.player.fire < 0) G.player.fire = 0;
  updateMartialMotion(dt, old);

  return old;
}
