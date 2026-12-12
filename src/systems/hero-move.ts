// The hero's own step each frame (app/loop.ts): moving toward where it is steered (keys, drag), its lean, and the
// basic attack on its clock. (Split from app/loop.ts, 2026-12-04, docs/archive/refactor-audit.md 2단계.)
import { run, runHero } from '../core/run';
import { G } from '../core/context';
import { W } from '../core/dom';
import { clamp } from '../core/math';
import { BASELINE } from '../data/baseline';
import { TUNE } from '../data/tune';
import { shoot, updateHeroMotion } from '../entities/player';
import { factor } from './factors';
import { skyStage } from './stage-info';
import { riftRate } from './rift';

export function updatePlayer(dt: number): number {
  if (G.keys.has('ArrowLeft') || G.keys.has('a')) runHero().target -= dt * 510;
  if (G.keys.has('ArrowRight') || G.keys.has('d')) runHero().target += dt * 510;
  runHero().target = clamp(runHero().target, 24, W - 24);
  if (TUNE.freeFlight && skyStage()) {
    if (G.keys.has('ArrowUp') || G.keys.has('w')) runHero().targetY -= dt * 430;
    if (G.keys.has('ArrowDown') || G.keys.has('s')) runHero().targetY += dt * 430;
    runHero().targetY = clamp(runHero().targetY, TUNE.skyMinY, TUNE.skyMaxY);
    runHero().y += (runHero().targetY - runHero().y) * (1 - Math.exp(-dt * 20));
  }
  const old = runHero().x;
  runHero().x += (runHero().target - runHero().x) * (1 - Math.exp(-dt * 24));
  runHero().tilt += (clamp((runHero().x - old) * 0.025, -0.24, 0.24) - runHero().tilt) * (1 - Math.exp(-dt * 12));
  runHero().fire -= dt;
  if (runHero().fire <= 0 && ['flight', 'boss'].includes(run().phase)) {
    shoot();
    // (균열: its attack speed buffs, systems/rift.ts)
    runHero().fire += (BASELINE.fireInterval * (1 - factor('fireRatePct'))) / riftRate();
  } else if (runHero().fire < 0) runHero().fire = 0;
  updateHeroMotion(dt, old);

  return old;
}
