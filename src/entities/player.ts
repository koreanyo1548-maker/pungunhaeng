import { run, runHero } from '../core/run';
import { present } from '../core/presentation';
import { TUNE } from '../data/tune';
import { emit } from '../core/events';
import { G } from '../core/context';
import { BASELINE } from '../data/baseline';
import { boom, chime, tone } from '../core/audio';
import { reduced } from '../core/dom';
import { fxRnd } from '../core/math';
import { BR } from '../data/branches';
import { HEROES } from '../data/heroes';
import { clearBullets, shotPower } from '../systems/combat';
import { riftShot } from '../systems/rift';
import { RIFT } from '../data/modes';

const RIFT_ART = RIFT.shot.art;
import { movementTier, skyStage } from '../systems/stage-info';
import { sceneFlow } from '../core/scene-port';
import { activeHeroId } from '../systems/formation';
import { basicShotOptions, cloneOffsets } from '../systems/hero-effects';
import { factor } from '../systems/factors';

export function damagePlayer() {
  if (G.mode !== 'play' || runHero().hp <= 0 || runHero().inv > 0 || run().hyper > 0 || run().phase === 'clear') return;
  runHero().hp--;
  // (보스전 무피격, a stage star: docs/hero-growth.md)
  if (run().phase === 'boss') {
    const stats = (run().stats ??= {});
    stats.bossHits = (stats.bossHits ?? 0) + 1;
  }
  run().combo = 0;
  run().lastHurt = G.time;
  runHero().inv = 1.9 + factor('hitInvuln');
  run().combo = 0;
  run().comboTimer = 0;
  G.shake = 11;
  G.flash = 0.2;
  // (the red edge, the white burst and the cracks: render/spectacle.ts; no '피격' label, the screen says it)
  present.hurt();
  if (!present.pfx('hurt', runHero().x, runHero().y)) {
    present.impact(runHero().x, runHero().y, '#c3ffff', 85);
    present.burst(runHero().x, runHero().y, '#b4ffff', 25, 220);
    present.ring(runHero().x, runHero().y, '#b4ffff', 10, 100, 0.4);
  }
  boom(true);
  if (navigator.vibrate) navigator.vibrate(40);
  if (runHero().hp <= 0) {
    const fallen = activeHeroId();
    run().heroHealth[fallen].fallen = true;
    present.label(HEROES[fallen].name + ' 전투불능', runHero().x, runHero().y - 65, '#ffac96', 20);
    sceneFlow.go('result', false);
  }
}
export function shoot() {
  runHero().muzzle = 0.09;
  runHero().swing = 1;
  runHero().swingCount++;
  if (!HEROES[activeHeroId()].slime && runHero().swingCount % 3 === 0)
    present.paintFX(1, runHero().x + 15, runHero().y - 35, 82, 0.22, -0.55, 0, 0.5);
  // Every hero shoots the same: one shot a volley at every level (the level raises its power), two lines side by side
  // while the 듀얼샷 item lasts; traits and gear add piercing, 그림자 분신 (a 권능) clones. In 균열 its buffs fan it
  // into 갈래, add piercing and make it larger (systems/rift.ts riftShot).
  const extra = basicShotOptions(),
    rift = riftShot(),
    pierce = (extra.pierceLeft ?? 0) + rift.pierce,
    lines = run().dual > 0 ? [-9, 9] : [0];
  for (const from of [0, ...cloneOffsets()])
    for (const x of lines)
      for (const a of rift.angles)
        G.shots.push({
          x: runHero().x + from + x,
          y: runHero().y - 34,
          prevY: runHero().y - 34,
          // BASELINE.shotSpeed: about 2.2 screen heights a second (docs/balance-baseline.md); straight up but in 균열
          vx: Math.sin(a) * BASELINE.shotSpeed,
          vy: Math.cos(a) * BASELINE.shotSpeed,
          damage: shotPower(),
          r: 5,
          // it hits as wide as it is drawn (data/tune.ts basicShot)
          w: TUNE.basicShot.reach * rift.size,
          size: rift.size === 1 ? undefined : 1 + (rift.size - 1) * RIFT_ART,
          kind: 'qi',
          phase: G.time,
          skill: 'cast' in HEROES[activeHeroId()].art ? activeHeroId() : undefined,
          basic: true,
          art: HEROES[activeHeroId()].slime ? 'slime' : undefined,
          ...extra,
          pierceLeft: pierce || undefined,
        });
  if (run().hyper <= 0) tone(850, 0.065, 'sine', 0.035, 250);
}
export function borrowedSword() {
  return skyStage() && HEROES[activeHeroId()].terrain === 'ground';
}
export function heroPose() {
  if (reduced || borrowedSword()) return 0;
  if (activeHeroId() === 'hongryeon') return Math.floor(G.time * 5) % 4;
  const airborne = HEROES[activeHeroId()].terrain === 'sky';
  if (airborne) return Math.abs(runHero().tilt) > 0.045 ? (runHero().tilt < 0 ? 2 : 3) : Math.floor(G.time * 4) % 2;
  return Math.floor(run().runPhase / 1.8) % 4;
}
export function updateMartialMotion(dt: number, oldX: number) {
  const tier = movementTier(),
    speed = Math.abs(runHero().x - oldX) / Math.max(0.001, dt);
  run().runPhase += dt * 18;
  run().jumpPhase += dt * 5;
  runHero().step = Math.max(0, runHero().step - dt);
  runHero().swing = Math.max(0, runHero().swing - dt * 7);
  run().stepTimer -= dt;
  run().ghostTimer -= dt;
  // Repeated short steps preserve control, rather than locking movement into a dash.
  if (speed > 90 && run().stepTimer <= 0) {
    runHero().step = 0.19;
    runHero().stepDir = Math.sign(runHero().x - oldX) || 1;
    run().stepTimer = 0.21;
    if (['flight', 'boss'].includes(run().phase)) {
      if (runHero().stepDir !== run().lastStepDir && G.time - (run().lastStepTime || -9) < 0.5) emit('zigzag');
      run().lastStepDir = runHero().stepDir;
      run().lastStepTime = G.time;
      emit('step', { x: oldX });
    }
    present.burst(runHero().x, runHero().y + 31, tier === 0 ? '#d7bd8b' : '#adf4e7', tier === 0 ? 6 : 4, 85);
    if (!reduced) present.afterimage({ x: oldX, y: runHero().y, pose: heroPose(), angle: runHero().tilt, life: 0.22 });
  }
  if ((speed > 80 || run().hyper > 0) && run().ghostTimer <= 0 && !reduced) {
    run().ghostTimer = 0.065;
    present.afterimage({ x: oldX, y: runHero().y + 5, pose: heroPose(), angle: runHero().tilt, life: 0.24 });
  }
  run().trailTimer -= dt;
  if (run().trailTimer <= 0) {
    run().trailTimer = tier === 0 ? 0.18 : tier === 1 ? 0.1 : 0.055;
    if (tier === 0) {
      present.footprint({
        x: runHero().x + (Math.floor(run().runPhase / Math.PI) % 2 ? 9 : -9),
        y: runHero().y + 39,
        life: 0.5,
        tier: 0,
      });
      present.burst(runHero().x, runHero().y + 39, '#d7c89e', 2, 35);
    } else if (tier === 2 || run().hyper > 0)
      present.particle({
        x: runHero().x + fxRnd(-9, 9),
        y: runHero().y + 40,
        vx: fxRnd(-12, 12),
        vy: run().hyper > 0 ? 260 : 95,
        life: 0.35,
        max: 0.35,
        r: 2,
        color: '#bffff0',
      });
  }
  if (tier === 1 && Math.sin(run().jumpPhase) >= 0 && Math.sin(run().jumpPhase - dt * 5) < 0) {
    present.footprint({ x: runHero().x, y: runHero().y + 40, life: 0.9, tier: 1 });
    present.ring(runHero().x, runHero().y + 35, '#ddffe6', 5, 42, 0.32);
    present.burst(runHero().x, runHero().y + 35, '#bcdfcc', 6, 65);
  }
}
