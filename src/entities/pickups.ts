// Pickups: 엽전 and the in-play items (docs/combat-stats.md). They drop from kills: each pops up from where the enemy
// was, slows, then falls (PICKUP_FALL) and leaves the screen unless it is caught; only a magnet (황연청, the 자석
// item) pulls them in (systems/loop.ts). A kill drops one 엽전 and, with BASELINE.itemDrop.chance, one item picked by its
// weights (a 무아지경 kill drops 엽전 only). An item hangs at the top of its pop (BASELINE.itemHang) before it falls. A 보물상자
// bursts into BASELINE.chest.coins 엽전, thrown wider and higher than a kill's (docs/balance-baseline.md):
//   hyper  무아지경: BASELINE.hyper.seconds of invincibility at BASELINE.hyper.speed × the run, cutting through all;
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
import { burst, label, ring } from '../render/fx';
import { actionCallout } from '../render/callout';
import { pfx, ramp } from '../render/pfx';
import { announce } from '../ui/hud';
import { hyperSeconds } from '../systems/hero-effects';
import { factor } from '../systems/factors';
import { COIN_SCORE, addScore } from '../systems/score';
import { BASELINE } from '../data/baseline';

const COIN = ramp('#ffdf87');

export type PickupKind = 'coin' | 'hyper' | 'magnet' | 'double' | 'dual';
/** the items a kill can drop (picked by BASELINE.itemDrop.weights) */
export const ITEMS = ['hyper', 'magnet', 'double', 'dual'] as const;
/** seconds the 자석, 점수 두 배 and 듀얼샷 items last */
export const ITEM_SECONDS = 5;
/** seconds of 점수 두 배: ITEM_SECONDS + the 점수 두 배 시간 factor (gear) */
export const doubleSeconds = () => ITEM_SECONDS + factor('doubleSeconds');
const secs = (n: number) => +n.toFixed(1);
/** how a pickup moves: it is thrown up at `pop` px/s (it rises about 90-145 px), sideways up to `spread` px/s
 *  (it bounces off the screen's sides), and gravity pulls it down faster and faster, up to `max` px/s (from the
 *  middle of the screen it reaches the hero about 1.1 s after the kill) */
export const PICKUP_FALL = { pop: [560, 720], spread: 170, gravity: 1800, max: 900 };
/** how close the hero has to come to take a pickup (px from its centre) */
export const PICKUP_REACH = { coin: 34, item: 44 };

/** 엽전 are small; items are taken from farther */
export const isCoinLike = (kind: PickupKind) => kind === 'coin';

/** A pickup at (x, y); `burst`: thrown wider and higher (a 보물상자's 엽전, to every side). */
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
/** 엽전 비 (a 필살기): `n` 엽전 fall from above the screen, spread across it and staggered in height. */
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
/** What a kill (not the boss) drops at (x, y): `coins` 엽전 and, with `items`, maybe one item. */
export function dropLoot(x: number, y: number, coins: number, items = true) {
  for (let i = 0; i < coins; i++) addPickup('coin', x + rnd(-15, 15), y + rnd(-10, 10));
  if (!items || random() >= BASELINE.itemDrop.chance * (1 + factor('dropPct'))) return;
  const kind = pickItem(random());
  addPickup(kind, x, y);
  G.state.drops[kind]++;
  if (kind === 'hyper') G.state.hyperDrops++;
}
/** the item a roll (0 to 1) picks by BASELINE.itemDrop.weights */
export function pickItem(roll: number): (typeof ITEMS)[number] {
  const w = BASELINE.itemDrop.weights;
  let left = roll * ITEMS.reduce((sum, kind) => sum + w[kind], 0);
  for (const kind of ITEMS) if ((left -= w[kind]) < 0) return kind;
  return ITEMS[ITEMS.length - 1];
}
/** A 보물상자 bursts into BASELINE.chest.coins 엽전 at (x, y), thrown to every side. */
export function dropChestCoins(x: number, y: number) {
  for (let i = 0; i < BASELINE.chest.coins; i++) addPickup('coin', x + rnd(-20, 20), y + rnd(-14, 14), true);
}
export function collect(p) {
  p.dead = true;
  if (p.kind === 'coin') {
    G.state.coins++;
    addScore(COIN_SCORE);
    emit('coin', { n: 1 });
    if (G.state.coins % 3 === 0) tone(1400 + (G.state.coins % 5) * 100, 0.045, 'sine', 0.045, 1800);
    if (!pfx('collect', p.x, p.y + 40, { palette: COIN })) burst(p.x, p.y, '#ffdf87', 3, 60);
  } else if (p.kind === 'magnet') {
    G.state.magnet = ITEM_SECONDS;
    actionCallout('magnet');
    ring(G.player.x, G.player.y, '#8fe3b0', 10, 170, 0.4);
    label('자석 ' + ITEM_SECONDS + '초', G.player.x, G.player.y - 60, '#8fe3b0', 18);
    chime();
  } else if (p.kind === 'double') {
    G.state.double = doubleSeconds();
    actionCallout('double');
    ring(G.player.x, G.player.y, '#ffd36e', 10, 170, 0.4);
    label('점수 두 배 ' + secs(G.state.double) + '초', G.player.x, G.player.y - 60, '#ffd36e', 18);
    chime();
  } else if (p.kind === 'dual') {
    G.state.dual = ITEM_SECONDS + factor('dualSeconds');
    actionCallout('dual');
    ring(G.player.x, G.player.y, '#ff9a7a', 10, 170, 0.4);
    label('듀얼샷 ' + secs(G.state.dual) + '초', G.player.x, G.player.y - 60, '#ff9a7a', 18);
    chime();
  } else {
    G.state.hyper = Math.max(G.state.hyper, hyperSeconds(BASELINE.hyper.seconds));
    actionCallout('hyper');
    G.player.inv = Math.max(G.player.inv, G.state.hyper + 0.6);
    G.hazards = [];
    G.flash = 0.22;
    ring(G.player.x, G.player.y, '#c5f9ff', 10, 200, 0.45);
    announce('無我之境', '무아지경', '잠시 무적 · 공격이 거세진다', '#c5ffff', 1.5);
    tone(160, 0.65, 'sawtooth', 0.14, 700);
  }
}
