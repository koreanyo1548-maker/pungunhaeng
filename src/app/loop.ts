// The simulation step (fixed 1/60 s) and the frame loop. update() sets the order things happen each step: timers and
// buffs, the hero, the stage's phase, 권능, enemies, hazards, pickups. The order matters (the gameplay random stream
// is drawn in this order), so it stays as it is. The parts live in their own files since 2026-12-04
// (docs/archive/refactor-audit.md 2단계): hero-move, shots, enemy-contacts, hazard-contacts, pickup-motion.
import { run, runHero } from '../core/run';
import { G } from '../core/context';
import { H, W } from '../core/dom';
import { BASELINE } from '../data/baseline';
import { hyperFinish } from '../entities/enemies';
import { effects } from '../render/fx';
import { draw } from '../render/renderer';
import { syncHUD } from '../ui/hud';
import { updateSkills } from '../systems/abilities';
import { updateVolley } from '../systems/combat';
import { updateEncounter } from '../systems/crystal';
import { updateElite } from '../systems/elite';
import { updateEnemies } from '../systems/enemy-contacts';
import { difficulty } from '../systems/stage-info';
import { updateHazards } from '../systems/hazard-contacts';
import { updatePlayer } from '../systems/hero-move';
import { speedFactor } from '../systems/ladder';
import { updatePickups } from '../systems/pickup-motion';
import { RUN_SCORE, addScore, runSpeed } from '../systems/score';
import { updateShots } from '../systems/shots';
import { updatePhase } from '../systems/stage-phases';
import { aimOn, updateAim } from '../systems/aim';

export function update(dt: number) {
  if (G.mode !== 'play') return;
  // (the hitstop, a slowdown after kills, was removed 2026-12-07: "하트스톱은 필요없고")
  const realDt = dt;
  G.time += dt;
  run().elapsed += dt;
  // the run speeds up with the stage's progress (systems/ladder.ts); 각성 runs BASELINE.hyper.speed times faster
  const pace = speedFactor() * (run().hyper > 0 ? BASELINE.hyper.speed : 1);
  run().distance += dt * runSpeed(run().stage) * pace;
  addScore(dt * RUN_SCORE);
  G.scrollStep = dt * (run().phase === 'clear' ? 500 : (185 + Math.min(difficulty() * 24, 120)) * Math.min(pace, 6));
  G.scroll += G.scrollStep;
  const hyperBefore = run().hyper;
  run().hyper = Math.max(0, run().hyper - dt);
  // 각성 ends with the whole screen bursting: the enemies left turn into 골드
  if (hyperBefore > 0 && run().hyper <= 0) hyperFinish();
  run().magnet = Math.max(0, run().magnet - dt);
  run().double = Math.max(0, run().double - dt);
  run().dual = Math.max(0, run().dual - dt);
  run().timeStop = Math.max(0, run().timeStop - dt);
  runHero().inv = Math.max(0, runHero().inv - dt);
  runHero().muzzle = Math.max(0, runHero().muzzle - dt);
  G.shake = Math.max(0, G.shake - realDt * 22);
  G.flash = Math.max(0, G.flash - realDt * 1.8);
  run().comboTimer -= dt;
  if (run().comboTimer <= 0) run().combo = 0;
  // 조준전: its own step, in depth, on its own lists (systems/aim.ts)
  if (aimOn()) {
    if (!updateAim(dt)) return;
    G.hudClock -= realDt;
    if (G.hudClock <= 0) {
      syncHUD();
      G.hudClock = 0.08;
    }
    return;
  }
  updatePlayer(dt);

  if (!updatePhase(dt)) return;
  updateSkills(dt);
  if (G.mode !== 'play') return;
  updateVolley(dt);
  updateElite(dt);
  updateShots(dt);
  if (!updateEnemies(dt)) return;
  if (!updateHazards(dt)) return;
  updatePickups(dt);
  G.shots = G.shots.filter(s => !s.dead && s.y > -40 && s.x > -20 && s.x < W + 20);
  G.enemies = G.enemies.filter(e => !e.dead);
  G.hazards = G.hazards.filter(h => !h.dead && h.y < H + 80 && h.x > -90 && h.x < W + 90);
  G.pickups = G.pickups.filter(p => !p.dead && p.y < H + 30 && p.life > 0);
  if (!updateEncounter(dt)) return;
  G.hudClock -= realDt;
  if (G.hudClock <= 0) {
    syncHUD();
    G.hudClock = 0.08;
  }
}

// Fixed timestep: the simulation always advances in 1/60 s steps, whatever the display refresh rate
// (60/90/120 Hz) or frame drops, so collisions, timers and balance behave the same on every device and a
// seeded run is reproducible. Rendering happens once per display frame.
export const STEP = 1 / 60;
const MAX_STEPS = 4; // after a long stall, drop the backlog instead of fast-forwarding
const EPS = 1e-6; // rAF timestamps jitter slightly; treat a frame that is a hair short of a step as a full step
let acc = 0;

function tick(dt: number) {
  if (G.mode === 'play') {
    update(dt);
    effects(dt);
  } else if (G.mode === 'title' || G.mode === 'loading') {
    G.time += dt;
    G.scroll += dt * 35;
  } else if (G.mode === 'result') {
    effects(dt);
    G.shake = Math.max(0, G.shake - dt * 20);
    G.flash = Math.max(0, G.flash - dt);
  }
}

export function frame(now: number) {
  acc += Math.min(0.25, (now - G.last) / 1000 || STEP);
  G.last = now;
  let steps = 0;
  while (acc >= STEP - EPS && steps < MAX_STEPS) {
    tick(STEP);
    acc -= STEP;
    steps++;
  }
  if (steps === MAX_STEPS) acc = 0;
  draw();
  requestAnimationFrame(frame);
}
