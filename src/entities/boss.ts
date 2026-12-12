import { run, runHero } from '../core/run';
import { present } from '../core/presentation';
import type { Boss } from '../core/state-types';
import { G } from '../core/context';
import { tone } from '../core/audio';
import { W } from '../core/dom';
import { clamp } from '../core/math';
import { bossHealth, region } from '../systems/stage-info';
import { BOSS_PATTERNS } from './boss-patterns';
import { FAR_Y, REST_Y } from './boss-patterns/shared';

export { ORB_R } from './boss-patterns/shared';

// The boss (2026-12-04, docs/archive/refactor-audit.md 3단계): its cycle here, its attacks in entities/boss-patterns/.

/** warning phase: clear the field and show the boss intro (entered via setPhase('warning')) */
export function bossSpawn() {
  run().phaseTimer = 2;
  run().hyper = 0;
  G.enemies = [];
  G.hazards = [];
  G.pickups = [];
  G.shots = [];
  G.rows.clear();
  G.banner = null;
  present.bossIntro({ type: region().type, life: 2, name: region().boss, color: region().color });
  present.ring(240, 300, region().color, 10, 300, 1.1);
  tone(130, 0.5, 'sawtooth', 0.1, 80);
}
/** boss phase: spawn the stage's boss (entered via setPhase('boss')) */
export function createBoss() {
  const hp = bossHealth();
  G.enemies.push({
    x: 240,
    y: FAR_Y,
    hp,
    maxHp: hp,
    type: region().type,
    size: 244,
    r: 62,
    phase: 0,
    hit: 0,
    boss: true,
    dead: false,
    action: 'enter',
    timer: 1.6,
    cast: 0,
    recoil: 0,
    enraged: false,
    trailClock: 0,
    pattern: 'fan',
    cycle: 0,
    attackTimer: 0,
    volley: 0,
  });
}
export function telegraphBoss(e: Boss) {
  e.pattern = region().patterns[e.cycle % region().patterns.length];
  e.cycle++;
  e.action = 'telegraph';
  const p = BOSS_PATTERNS[e.pattern];
  e.timer = p.warn;
  e.targetX = clamp(runHero().x, 64, W - 64);
  e.targetY = runHero().y;
  e.attackTimer = 0;
  e.volley = 0;
  present.paintFX(6, e.x, e.y + 15, 140, 0.55, 0, 0, 0.5);
  // (what it aims at locks when the warning starts, never tracks during the attack)
  p.lock?.(e);
  tone(240, 0.17, 'triangle', 0.1, 390);
}
/** one volley of the boss's attack, with its cast, sound and ring */
export function bossAttack(e: Boss) {
  BOSS_PATTERNS[e.pattern].volley?.(e);
  e.cast = 0.32;
  present.paintFX(1, e.x, e.y + 55, 135, 0.32, Math.PI / 2, 0, 0.75);
  e.volley++;
  tone(210, 0.12, 'triangle', 0.1, 100);
  present.ring(e.x, e.y + 60, region().color, 5, 38, 0.2);
}
/** after an attack: a 빈틈 the boss shows for a while (it takes more damage, entities/enemies.ts) */
function recover(e: Boss) {
  e.action = 'recover';
  e.timer = 2.2;
  present.label('빈틈!', e.x, e.y + 95, '#bdffe8', 21);
}
/** The boss's cycle, the same for every pattern (entities/boss-patterns/): it comes in, warns, attacks, shows a 빈틈,
 *  and warns with its next pattern. */
export function updateBoss(e: Boss, dt: number) {
  e.timer -= dt;
  e.cast = Math.max(0, (e.cast || 0) - dt);
  e.trailClock = (e.trailClock || 0) - dt;
  for (const p of Object.values(BOSS_PATTERNS)) p.everyStep?.(e, dt);
  if (e.action === 'enter') {
    e.y += (REST_Y - e.y) * (1 - Math.exp(-dt * 3));
    if (e.timer <= 0) {
      e.y = REST_Y;
      telegraphBoss(e);
    }
  } else if (e.action === 'telegraph') {
    const p = BOSS_PATTERNS[e.pattern];
    p.aiming?.(e, dt);
    if (e.timer <= 0) {
      e.action = 'attack';
      e.timer = p.attackTime(e);
      e.attackTimer = 0;
      p.start?.(e);
    }
  } else if (e.action === 'attack') {
    const p = BOSS_PATTERNS[e.pattern];
    if (p.attacking) p.attacking(e, dt);
    else {
      e.attackTimer -= dt;
      if (e.attackTimer <= 0) {
        bossAttack(e);
        e.attackTimer = p.cadence(e);
      }
    }
    if (e.timer <= 0) (p.end ?? recover)(e);
  } else if (e.action === 'return') {
    e.y += (REST_Y - e.y) * (1 - Math.exp(-dt * 4));
    if (e.timer <= 0) {
      e.y = REST_Y;
      e.action = 'recover';
      e.timer = 2.5;
      present.label('빈틈!', e.x, e.y + 95, '#bdffe8', 21);
    }
  } else if (e.action === 'recover') {
    e.x += (240 - e.x) * (1 - Math.exp(-dt * 1.8));
    if (e.timer <= 0) telegraphBoss(e);
  }
}
