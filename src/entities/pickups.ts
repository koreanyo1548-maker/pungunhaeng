import { run, runHero } from '../core/run';
import { present } from '../core/presentation';
import type { Pickup } from '../core/state-types';
// Pickups: 골드 and the in-play items (docs/combat-stats.md). They drop from kills: each pops up from where the enemy
// was, slows, then falls (PICKUP_FALL) and leaves the screen unless it is caught; only the 자석
// item pulls 골드 in (systems/pickup-motion.ts). A kill drops one 골드 and, with BASELINE.itemDrop.chance, one item picked by its
// weights (a 각성 kill drops 골드 only). An item hangs at the top of its pop (BASELINE.itemHang) before it falls. A 보물상자
// bursts into BASELINE.chest.coins 골드, thrown wider and higher than a kill's (docs/archive/balance-baseline.md):
//   hyper  각성: BASELINE.hyper.seconds of invincibility at BASELINE.hyper.speed × the run, cutting through all;
//          the end bursts the screen (entities/enemies.ts hyperFinish)
//   magnet 자석: pickups are pulled in for ITEM_SECONDS
//   double 점수 두 배: score counts twice for ITEM_SECONDS (systems/score.ts addScore)
//   dual   듀얼샷: the basic attack fires two lines for ITEM_SECONDS (entities/player.ts shoot)
// Taking an item whose effect is running sets it back to its full time (it does not stack).
import { G } from '../core/context';
import { emit } from '../core/events';
import { chime, tone } from '../core/audio';
import { rnd } from '../core/math';
import { W } from '../core/dom';
import { random } from '../core/rng';
import { ramp } from '../core/color';
import { hyperSeconds } from '../systems/hero-effects';
import { factor } from '../systems/factors';
import { COIN_SCORE, addScore } from '../systems/score';
import { BASELINE } from '../data/baseline';

const COIN = ramp('#ffdf87');

export type { PickupKind } from '../core/state-types';
import type { PickupKind } from '../core/state-types';
/** the items a kill can drop (picked by BASELINE.itemDrop.weights) */
export const ITEMS = ['hyper', 'magnet', 'double', 'dual'] as const;
/** seconds the 자석, 점수 두 배 and 듀얼샷 items last */
export const ITEM_SECONDS = 5;
/** seconds of 점수 두 배: ITEM_SECONDS + the 점수 두 배 시간 factor (gear) */
export const doubleSeconds = () => ITEM_SECONDS + factor('doubleSeconds');
// (how pickups move and how close the hero takes them: data/pickups.ts)
export { PICKUP_FALL, PICKUP_REACH } from '../data/pickups';
import { PICKUP_FALL } from '../data/pickups';

/** 골드 are small; items are taken from farther */
export const isCoinLike = (kind: PickupKind) => kind === 'coin';

/** A pickup at (x, y); `burst`: thrown wider and higher (a 보물상자's 골드, to every side). */
export function addPickup(kind: PickupKind, x: number, y: number, burst = false) {
  const wide = burst ? 2.2 : 1;
  G.pickups.push({
    kind,
    x,
    y,
    r: isCoinLike(kind) ? 12 : 24,
    life: 10,
    phase: rnd(0, 6),
    vx: rnd(-PICKUP_FALL.spread, PICKUP_FALL.spread) * wide,
    vy: -rnd(PICKUP_FALL.pop[0], PICKUP_FALL.pop[1]) * (burst ? 1.15 : 1),
    hang: isCoinLike(kind) ? 0 : BASELINE.itemHang,
  });
}
/** 골드 비 (a 필살기): `n` 골드 fall from above the screen, spread across it and staggered in height. */
export function rainCoins(n: number) {
  for (let i = 0; i < n; i++)
    G.pickups.push({
      kind: 'coin',
      x: ((i + 0.5) * W) / n + rnd(-12, 12),
      y: -rnd(20, 700),
      r: 12,
      life: 10,
      phase: rnd(0, 6),
      vx: 0,
      vy: rnd(0, 120),
      hang: 0,
    });
}
/** What a kill (not the boss) drops at (x, y): `coins` 골드 and, with `items`, maybe one item. */
export function dropLoot(x: number, y: number, coins: number, items = true) {
  for (let i = 0; i < coins; i++) addPickup('coin', x + rnd(-15, 15), y + rnd(-10, 10));
  if (!items || random() >= BASELINE.itemDrop.chance * (1 + factor('dropPct'))) return;
  const kind = pickItem(random());
  addPickup(kind, x, y);
  run().drops[kind]++;
  if (kind === 'hyper') run().hyperDrops++;
}
/** the item a roll (0 to 1) picks by BASELINE.itemDrop.weights */
export function pickItem(roll: number): (typeof ITEMS)[number] {
  const w = BASELINE.itemDrop.weights;
  let left = roll * ITEMS.reduce((sum, kind) => sum + w[kind], 0);
  for (const kind of ITEMS) if ((left -= w[kind]) < 0) return kind;
  return ITEMS[ITEMS.length - 1];
}
/** A 보물상자 bursts into BASELINE.chest.coins 골드 at (x, y), thrown to every side. */
export function dropChestCoins(x: number, y: number) {
  for (let i = 0; i < BASELINE.chest.coins; i++) addPickup('coin', x + rnd(-20, 20), y + rnd(-14, 14), true);
}
/** What taking each kind does (2026-12-04, docs/archive/refactor-audit.md 2단계: one entry per kind, the type makes the list
 *  complete). Its picture is in render/projectiles.ts. */
const TAKE: Record<PickupKind, (p: Pickup) => void> = {
  coin: p => {
    run().coins++;
    addScore(COIN_SCORE);
    emit('coin', { n: 1 });
    if (run().coins % 3 === 0) tone(1400 + (run().coins % 5) * 100, 0.045, 'sine', 0.045, 1800);
    if (!present.pfx('collect', p.x, p.y + 40, { palette: COIN })) present.burst(p.x, p.y, '#ffdf87', 3, 60);
  },
  magnet: () => {
    run().magnet = ITEM_SECONDS;
    present.ring(runHero().x, runHero().y, '#8fe3b0', 10, 170, 0.4);
    chime();
  },
  double: () => {
    run().double = doubleSeconds();
    present.ring(runHero().x, runHero().y, '#ffd36e', 10, 170, 0.4);
    chime();
  },
  dual: () => {
    run().dual = ITEM_SECONDS + factor('dualSeconds');
    present.ring(runHero().x, runHero().y, '#ff9a7a', 10, 170, 0.4);
    chime();
  },
  hyper: () => {
    run().hyper = Math.max(run().hyper, hyperSeconds(BASELINE.hyper.seconds));
    runHero().inv = Math.max(runHero().inv, run().hyper + 0.6);
    G.hazards = [];
    G.flash = 0.22;
    present.ring(runHero().x, runHero().y, '#c5f9ff', 10, 200, 0.45);
    tone(160, 0.65, 'sawtooth', 0.14, 700);
  },
};
export function collect(p: Pickup) {
  p.dead = true;
  TAKE[p.kind](p);
}
