import type { Boss } from '../core/state-types';
import { HERO_OUTLINE, atPlane, enemyFace, hazardFace, planeRules, touches } from '../systems/plane';
import { enemyR, heroR } from '../core/view';
import { G } from '../core/context';
import { boom, tone } from '../core/audio';
import { BOSS_Y, H, W, reduced } from '../core/dom';
import { clamp } from '../core/math';
import { TUNE } from '../data/tune';
import { damagePlayer } from './player';
import { label, paintFX, ring } from '../render/fx';
import { bossHealth, difficulty, region } from '../systems/flow';

/** where the boss stands, and where it comes in and back from: in the perspective view far away, its head just below
 *  the boss bar (centre at about 29% of the screen; the user, 2026-12-03: further back than 180, so its fan has room
 *  to spread); in the top view as before */
const REST_Y = planeRules ? 120 : BOSS_Y,
  FAR_Y = planeRules ? -260 : -140;

/** warning phase: clear the field and show the boss intro (entered via setPhase('warning')) */
export function bossSpawn() {
  G.state.phaseTimer = 2;
  G.state.hyper = 0;
  G.enemies = [];
  G.hazards = [];
  G.pickups = [];
  G.shots = [];
  G.rows.clear();
  G.banner = null;
  G.bossIntro = { type: region().type, life: 2, total: 2, name: region().boss, color: region().color };
  ring(240, 300, region().color, 10, 300, 1.1);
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
  e.pattern = region().patterns[e.cycle % 3];
  e.cycle++;
  e.action = 'telegraph';
  e.timer = e.pattern === 'fan' ? 1.15 : 1.4;
  e.targetX = clamp(G.player.x, 64, W - 64);
  e.targetY = G.player.y;
  e.attackTimer = 0;
  e.volley = 0;
  paintFX(6, e.x, e.y + 15, 140, 0.55, 0, 0, 0.5);
  // The safe lane/target locks when the warning starts, never tracks during the attack.
  if (e.pattern === 'lanes') {
    e.safeLane = clamp(Math.round((G.player.x - 48) / 96) + (e.cycle % 2 ? 1 : -1), 0, 4);
    e.gapX = firstGap(e);
  }
  tone(240, 0.17, 'triangle', 0.1, 390);
}
/** 원근 (docs/perspective-world.md): the boss stays where it is and throws orbs — faces that grow as they come and are
 *  judged at the hero's face (systems/plane.ts), to be dodged only. Every volley leaves a gap the hero's whole picture
 *  fits through (GAP from its middle to the nearest orb: the orb's glow plus the hero's outline, and 4 px), and a gap that moves
 *  never moves further than the hero can go in time (tests/e2e/boss-orbs.mjs checks both). Simplified 탄막:
 *  - 'lanes': a wall with a gap straight down; the next wall's gap is beside it (layered walls); the first gap is
 *    shown during the warning;
 *  - 'fan', by turns: a fan from the boss with its gap away from where the hero was (denser below 45% health), then a
 *    burst of three at where the hero is now. */
/** a boss orb's radius (2026-12-03 사용자: 20% smaller, it was 20) */
export const ORB_R = 16;
const GAP = () => hazardFace({ kind: 'orb', r: ORB_R }).edge + HERO_OUTLINE + 4,
  /** how far a wall's gap moves from one wall to the next (px; walls come 0.5 s apart) */
  GAP_SHIFT = 120,
  /** how far apart a fan's orbs arrive (px): at full health, and below 45% */
  FAN_STEP = { full: 160, low: 128 },
  /** seconds the second fan comes behind the first */
  FAN_AFTER = 0.6;
function orb(x: number, y: number, vx: number, vy: number) {
  G.hazards.push({ kind: 'orb', x, y, vx, vy, r: ORB_R, warn: 0, color: region().color });
}
/** where a row's orbs arrive across the field: every `step` px outward from a gap at `gap`, inside the field */
function rowAround(gap: number, step: number) {
  const xs: number[] = [];
  for (let x = gap - GAP(); x >= 8; x -= step) xs.push(x);
  for (let x = gap + GAP(); x <= W - 8; x += step) xs.push(x);
  return xs;
}
/** the first wall's gap: beside the hero's lane when the warning starts (the same lane rule as the top view) */
export const firstGap = (e: Boss) => clamp(48 + e.safeLane * 96, 80, W - 80);
const orbSpeed = () => 210 + Math.min(70, difficulty() * 14);
/** a fan from the boss whose orbs arrive every `step` px outward from a gap at `gap` (sideways speeds set so each
 *  arrives where meant) */
function fan(e: Boss, gap: number, step: number) {
  const speed = orbSpeed(),
    originY = e.y + 40,
    time = (G.player.y - originY) / speed;
  for (const x of rowAround(gap, step)) orb(e.x, originY, (x - e.x) / time, speed);
}
function orbAttack(e: Boss) {
  const speed = orbSpeed(),
    originY = e.y + 40,
    // seconds an orb takes from the boss to the hero's line: sideways speeds are set so it arrives where meant
    time = (G.player.y - originY) / speed;
  if (e.pattern === 'lanes') {
    // a solid wall (glows meeting, no room between bodies) with the gap; every other wall has it GAP_SHIFT toward the middle
    const gap = e.gapX! + (e.volley % 2 ? (e.gapX! < W / 2 ? GAP_SHIFT : -GAP_SHIFT) : 0);
    for (const x of rowAround(gap, 64)) orb(x, originY, 0, speed * 0.9);
  } else if (e.volley % 2 === 0) {
    // two fans from the boss, the second FAN_AFTER s behind with its orbs half a step over (2026-12-03 사용자: wide
    // enough to read as dodgeable, "피할 수 없을 것처럼 보이는 간격", and two to keep the threat). The first's gap is
    // 150 px to one side of where the hero was (the side turns each time); the second's moves half a step toward the
    // middle. Its orbs arrive FAN_STEP apart, denser below 45% health.
    const step = e.hp < e.maxHp * 0.45 ? FAN_STEP.low : FAN_STEP.full,
      first = clamp(e.targetX + (e.volley % 4 ? -150 : 150), 80, W - 80);
    fan(e, first, step);
    // the second is thrown FAN_AFTER s later (updateBoss)
    e.lateFan = { wait: FAN_AFTER, gap: first + (first < W / 2 ? step / 2 : -step / 2), step };
  } else {
    // a burst of three at where the hero is now, one after another
    for (let i = 0; i < 3; i++) orb(e.x, originY - i * 46, (G.player.x - e.x) / (time + (i * 46) / speed), speed);
  }
}
export function bossAttack(e: Boss) {
  const speed = 200 + Math.min(80, difficulty() * 16),
    originY = e.y + 60;
  if (planeRules) orbAttack(e);
  else if (e.pattern === 'fan') {
    const aim = Math.atan2(e.targetY - originY, e.targetX - e.x),
      count = e.hp < e.maxHp * 0.45 ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const a = aim + (i - (count - 1) / 2) * 0.23;
      G.hazards.push({
        kind: 'bullet',
        x: e.x,
        y: originY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: 8,
        warn: 0,
        color: region().color,
      });
    }
  } else if (e.pattern === 'lanes') {
    for (let lane = 0; lane < 5; lane++) {
      if (lane === e.safeLane) continue;
      for (const offset of [-22, 0, 22])
        G.hazards.push({
          kind: 'bullet',
          x: 48 + lane * 96 + offset,
          y: originY,
          vx: 0,
          vy: speed + 75,
          r: 10,
          warn: 0,
          color: region().color,
        });
    }
  }
  e.cast = 0.32;
  paintFX(1, e.x, e.y + 55, 135, 0.32, Math.PI / 2, 0, 0.75);
  e.volley++;
  tone(210, 0.12, 'triangle', 0.1, 100);
  ring(e.x, originY, region().color, 5, 38, 0.2);
}
export function updateBoss(e: Boss, dt: number) {
  e.timer -= dt;
  e.cast = Math.max(0, (e.cast || 0) - dt);
  e.trailClock = (e.trailClock || 0) - dt;
  // (원근: a fan's second throw, orbAttack)
  if (e.lateFan && (e.lateFan.wait -= dt) <= 0) {
    fan(e, e.lateFan.gap, e.lateFan.step);
    e.lateFan = undefined;
    e.cast = 0.32;
    ring(e.x, e.y + 40, region().color, 5, 38, 0.2);
  }
  if (e.action === 'enter') {
    e.y += (REST_Y - e.y) * (1 - Math.exp(-dt * 3));
    if (e.timer <= 0) {
      e.y = REST_Y;
      telegraphBoss(e);
    }
  } else if (e.action === 'telegraph') {
    if (e.pattern === 'dive') e.x += (e.targetX - e.x) * (1 - Math.exp(-dt * 6));
    if (e.timer <= 0) {
      e.action = 'attack';
      // (원근: from far away the charge runs on till it is out past the hero)
      e.timer =
        e.pattern === 'dive'
          ? planeRules
            ? (H + 140 - e.y) / 920
            : 0.82
          : e.pattern === 'fan'
            ? planeRules
              ? 1.5
              : 1.2
            : 1.5;
      e.attackTimer = 0;
      if (e.pattern === 'dive') {
        e.cast = 0.4;
        paintFX(1, e.x, e.y, 180, 0.4, 1.5);
        boom();
        ring(e.x, e.y, region().color, 20, 90, 0.4);
      }
    }
  } else if (e.action === 'attack') {
    if (e.pattern === 'dive') {
      if (e.trailClock <= 0 && !reduced) {
        e.trailClock = 0.07;
        G.bossTrails.push({ type: e.type, x: e.x, y: e.y, size: e.size, pose: 2, life: 0.28, total: 0.28 });
      }
      const prevY = e.y;
      e.y += dt * 920;
      // (원근: the charge is judged as the boss crosses the hero's face, as any enemy, systems/plane.ts; it goes on
      // past the hero and out, and comes back from far away)
      if (
        planeRules
          ? atPlane(prevY, e.y) && touches(e.x, enemyFace(e))
          : Math.abs(G.player.x - e.x) < enemyR(e) + heroR(10) && Math.abs(G.player.y - e.y) < enemyR(e) + heroR(12)
      )
        damagePlayer();
    } else {
      e.attackTimer -= dt;
      if (e.attackTimer <= 0) {
        bossAttack(e);
        // (원근: after a fan, the wait is FAN_AFTER longer, so the next burst comes after its second fan, not with it)
        e.attackTimer = e.pattern === 'fan' ? 0.4 + (planeRules && e.volley % 2 ? FAN_AFTER : 0) : 0.5;
      }
    }
    if (e.timer <= 0) {
      if (e.pattern === 'dive') {
        e.action = 'return';
        e.timer = 1.1;
        e.y = FAR_Y;
        e.x = 240;
        G.hazards = [];
        // it comes back from far away: a burst of dust where it rises (drawn faded in, render/renderer.ts)
        ring(240, REST_Y - 30, region().color, 14, 160, 0.6);
        paintFX(6, 240, REST_Y - 30, 260, 0.6, 0, 0, 0.6);
      } else {
        e.action = 'recover';
        e.timer = 2.2;
        label('빈틈!', e.x, e.y + 95, '#bdffe8', 21);
      }
    }
  } else if (e.action === 'return') {
    e.y += (REST_Y - e.y) * (1 - Math.exp(-dt * 4));
    if (e.timer <= 0) {
      e.y = REST_Y;
      e.action = 'recover';
      e.timer = 2.5;
      label('빈틈!', e.x, e.y + 95, '#bdffe8', 21);
    }
  } else if (e.action === 'recover') {
    e.x += (240 - e.x) * (1 - Math.exp(-dt * 1.8));
    if (e.timer <= 0) telegraphBoss(e);
  }
}
