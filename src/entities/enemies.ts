import { run, runHero } from '../core/run';
import type { Flight, Foe } from '../core/state-types';
import { present } from '../core/presentation';
import { BAT_DRAW_SIZE } from '../core/slime-battle-art';
import { setPhase } from '../systems/stage-phases';
import { random } from '../core/rng';
import { emit } from '../core/events';
import { G } from '../core/context';
import { boom, tone } from '../core/audio';
import { W, reduced } from '../core/dom';
import { clamp, fxRnd, rnd } from '../core/math';
import { RANKS, scaled } from '../data/enemies';
import { TUNE } from '../data/tune';
import { dropChestCoins, dropLoot } from './pickups';
import { recordStat } from '../systems/stats';
import { gainCrystal, placeCrystal } from '../systems/crystal';
import { ROW_CLEAR_SCORE, addScore, bossScore, comboMult, killScore } from '../systems/score';
import { ramp } from '../core/color';
import { hasSkill } from '../systems/skill-state';
import { difficulty, enemyHealth, region } from '../systems/stage-info';
import { rowTiers, stepTier, strongTier } from '../systems/ladder';
import { BASELINE } from '../data/baseline';
import { coinsForKill, critical, onComboKill } from '../systems/hero-effects';
import { catchElite } from '../systems/elite';
import { riftOn, takeBuff } from '../systems/rift';

const ENRAGE = ramp('#ffa475');
/** where a row's slot i starts, and the 요격전 formation it flies in (systems/raid.ts) */
export type RowPlace = (i: number) => { x: number; y: number; fly?: Flight };
/** A row of five: in the stage mode across the field's five lanes; in 요격전 placed by its formation (`place`). The
 *  gameplay rolls are the same either way (a 보물상자's slot, the tiers, a rock per slot). `retier` (요격전's rhythm,
 *  systems/raid.ts) turns the ladder's tier of an enemy slot into another, after the same rolls. Returns the row's id. */
export function spawnRow(place?: RowPlace, retier?: (tier: number) => number) {
  // the tier ladder (systems/ladder.ts): the step's tier, and in the second half of the step 1 to 5 slots one tier up;
  // now and then a slot holds a 보물상자 instead (as strong as the step's strong tier, it bursts into 골드)
  const id = ++G.rowId,
    chestSlot = random() < BASELINE.chest.perRow ? Math.floor(rnd(0, 5)) : -1;
  G.rows.set(id, { remaining: 5, missed: false });
  if (chestSlot >= 0) run().drops.chest++;
  const tiers = rowTiers(),
    base = stepTier();
  for (let i = 0; i < 5; i++) {
    const tier = retier ? retier(tiers[i]) : tiers[i],
      rank = tier - 1,
      r = RANKS[rank],
      hp = enemyHealth(tier),
      stagger = run().stage % 3 === 0 ? Math.abs(i - 2) * 22 : run().stage % 3 === 2 ? i * 16 : 0,
      at = place?.(i) ?? { x: 48 + i * 96, y: -70 - stagger };
    if (i === chestSlot) {
      const ch = enemyHealth(strongTier());
      G.enemies.push({
        x: at.x,
        baseX: at.x,
        y: at.y,
        fly: at.fly && { ...at.fly },
        hp: ch,
        maxHp: ch,
        type: 0,
        rank: strongTier() - 1,
        tier: strongTier(),
        chest: true,
        size: scaled(88),
        r: scaled(28),
        color: '#e8b45a',
        phase: rnd(0, 6.28),
        hit: 0,
        row: id,
        weak: false,
        dead: false,
      });
      continue;
    }
    // 바위 (rock terrain: S4, not on S1) and the 검총 (`gate`, out of play) stones: as strong as the step's strong tier
    const terrain = region().terrain,
      rockChance = region().noRocks ? 0 : terrain === 'rock' ? TUNE.rockChance : terrain === 'gate' ? 0.15 : 0;
    if (random() < rockChance) {
      const rh = enemyHealth(strongTier());
      G.enemies.push({
        x: at.x,
        baseX: at.x,
        y: at.y,
        fly: at.fly && { ...at.fly },
        hp: rh,
        maxHp: rh,
        type: 0,
        rank: 2,
        tier: strongTier(),
        rock: true,
        size: scaled(74),
        r: scaled(27),
        color: '#c9b391',
        phase: rnd(0, 6.28),
        hit: 0,
        row: id,
        weak: false,
        dead: false,
        shape: Array.from({ length: 9 }, () => fxRnd(0.78, 1.08)),
      });
      continue;
    }
    G.enemies.push({
      x: at.x,
      baseX: at.x,
      y: at.y,
      fly: at.fly && { ...at.fly },
      hp,
      maxHp: hp,
      type: r.type,
      rank,
      tier,
      size: r.size,
      r: r.r,
      // its face in the perspective view: bats on the ground stages are drawn at one size (systems/plane.ts)
      face: region().world === 2 ? undefined : BAT_DRAW_SIZE,
      color: r.color,
      phase: rnd(0, 6.28),
      hit: 0,
      row: id,
      weak: tier === base,
      dead: false,
    });
  }
  // the 권능 결정체 due (systems/crystal.ts): one slot of this row carries it
  placeCrystal(id);
  return id;
}
/** The end of 각성: the whole screen bursts, and every enemy on it (not the boss) turns into 골드. */
export function hyperFinish() {
  if (G.mode !== 'play') return;
  for (const e of G.enemies) if (!e.dead && !e.boss && !e.elite && e.y > -40) kill(e, true);
  G.flash = Math.max(G.flash, 0.35);
  G.shake = Math.max(G.shake, 8);
  present.ring(runHero().x, runHero().y, '#fff2b0', 20, 520, 0.55);
  tone(120, 0.5, 'sawtooth', 0.16, 600);
}
export function resolveRow(e: Foe, missed = false) {
  const row = G.rows.get(e.row);
  if (!row) return;
  row.missed ||= missed;
  row.remaining--;
  if (row.remaining === 0) {
    if (!row.missed) {
      addScore(ROW_CLEAR_SCORE);
      if (!run().blasting)
        present.label(`한 줄 전멸 +${ROW_CLEAR_SCORE * (run().double > 0 ? 2 : 1)}`, W / 2, 270, '#a3ffe0', 18);
      present.ring(240, 270, '#a3ffe0', 10, 160, 0.42);
      tone(880, 0.12, 'sine', 0.12, 1320);
      if (!run().blasting) {
        emit('rowClear');
      }
    }
    G.rows.delete(e.row);
  }
}
export function kill(e: Foe, byHyper = false) {
  if (e.dead) return;
  if (e.elite) {
    // the 정예 적: no kill count, combo or loot, a 장비 상자 (systems/elite.ts)
    e.dead = true;
    present.wreck(e, 0.6);
    // (the 정예 적's blast: the kill blast's 안 B, larger and wider than a common kill; docs/fx-guidelines.md)
    present.moment('eliteKill', { x: e.x, y: e.y, size: e.face ?? e.size, color: e.color ?? '#ff8f6e', foe: e });
    G.shake = Math.max(G.shake, 8);
    boom(true);
    catchElite(e);
    return;
  }
  e.dead = true;
  // a 권능 결정체 is taken at once, however the enemy fell (shots, 필살기, 각성)
  if (e.crystal) gainCrystal(e);
  run().kills++;
  run().combo++;
  run().comboTimer = 2;
  const dy = runHero().y - e.y,
    // 근접 × is for the player's own close kills: not the boss, not what 각성 cuts down by itself
    near = e.boss || byHyper ? 1 : dy < TUNE.nearDy ? 3 : dy < 304 ? 2 : 1,
    mult = comboMult(run().combo);
  addScore((e.boss ? bossScore(run().stage) : killScore(e.rank)) * near * mult);
  const color = e.boss ? region().color : e.color;
  if (e.boss) {
    present.wreck(e, 1.3);
    present.paintFX(1, e.x, e.y, 190, 0.38, fxRnd(-0.6, 0.6));
    const shade = ramp(color);
    if (!present.pfx('plasma', e.x, e.y, { palette: shade, accent: shade.slice(1, 6) })) {
      present.impact(e.x, e.y, color, 180);
      present.burst(e.x, e.y, color, 65, 330);
      present.ring(e.x, e.y, color, 8, 300, 1);
    }
  }
  // (an enemy's kill: its effect is chosen in src/fx/registry.ts and tuned in the effect studio, `npm run fx`)
  else present.moment('kill', { x: e.x, y: e.y, size: e.face ?? e.size, color, foe: e });
  if (e.boss) G.shake = Math.max(G.shake, 14);
  if (!byHyper) {
    if (G.time - G.lastBoom > 0.055 || e.boss) {
      boom(e.boss);
      G.lastBoom = G.time;
    }
  }
  if (e.boss) {
    present.finisher(e.x, e.y);
    for (let i = 0; i < 5; i++)
      present.paintFX(
        3,
        e.x + (i ? fxRnd(-70, 70) : 0),
        e.y + (i ? fxRnd(-65, 65) : 0),
        i ? 150 : 330,
        0.65,
        i * 0.7,
        i * 0.14,
      );
    G.flash = reduced ? 0.06 : 0.24;
    run().cleared++;
    setPhase('clear');
  } else {
    onComboKill();
    // 균열: nothing drops; a buff carrier gives its buff (systems/rift.ts)
    if (riftOn()) takeBuff(e);
    // 각성 kills drop 골드 only: an item from them could chain 각성 without end
    else if (e.chest) dropChestCoins(e.x, e.y);
    else dropLoot(e.x, e.y, coinsForKill(), !byHyper);
    if (near > 1 && !run().blasting) present.label('근접 ×' + near, e.x, e.y, '#ffe0a0', 15);
    resolveRow(e);
    if (run().combo % 10 === 0) {
      if (!run().blasting) present.label(run().combo + ' 연속!', 240, 205, '#fff3b8', 22);
      tone(720, 0.15, 'triangle', 0.13, 1100);
      // every 10th kill of a 연속 처치 (마왕의 진노); not from the 필살기, which clears the screen at once
      if (!run().blasting) emit('combo', { combo: run().combo });
    }
    if (!byHyper && !run().blasting) {
      if (runHero().y - e.y < TUNE.nearDy) {
        emit('nearKill', { e });
      }
      emit('kill', { e });
    }
    // the kill count of the stats takes every kill but 각성's
    if (!byHyper) recordStat('kills');
  }
}
export function hitEnemy(e: Foe, damage: number, skill?: string) {
  if (e.dead || (e.boss && ['enter', 'return'].includes(e.action))) return;
  if (e.elite) {
    // every hit takes one, whatever its damage (docs/equipment-plan.md, 2장)
    e.hp -= 1;
    e.hit = 0.055;
    e.recoil = 0.12;
    if (G.time - (e.lastImpact ?? -1) > 0.085) {
      e.lastImpact = G.time;
      present.contactFX(e);
    }
    if (e.hp <= 0) kill(e);
    return;
  }
  const dealt = critical(e, damage) * (e.boss && e.action === 'recover' ? 1.6 : 1);
  e.hp -= dealt;
  present.damage(e, e.x, e.y - e.r - 8, dealt, dealt > damage * (e.boss && e.action === 'recover' ? 1.6 : 1));
  e.hit = 0.055;
  e.recoil = 0.12;
  if (G.time - (e.lastImpact ?? -1) > 0.085) {
    e.lastImpact = G.time;
    if (skill) present.skillCue(skill, e.x, e.y, e.boss ? 95 : 62, true);
    else if (e.hp > 0) present.contactFX(e);
  }
  if (e.boss && !e.enraged && e.hp > 0 && e.hp < e.maxHp * 0.45) {
    e.enraged = true;
    present.paintFX(3, e.x, e.y, 230, 0.65);
    if (!present.pfx('mana', e.x, e.y + 60, { palette: ENRAGE })) present.ring(e.x, e.y, '#ffa475', 20, 150, 0.5);
    present.label('광폭화', 240, 190, '#ffc591', 24);
    tone(100, 0.3, 'triangle', 0.2, 50);
  }
  if (e.hp <= 0) kill(e);
}
export function meteor() {
  const x = clamp(runHero().x + rnd(-28, 28), 30, W - 30);
  G.hazards.push({ kind: 'meteor', x, y: -70, warn: BASELINE.meteor.warn, r: 23, vy: 620 });
  if (!region().singleMeteor) {
    const other = x < W / 2 ? W - 65 : 65;
    G.hazards.push({ kind: 'meteor', x: other, y: -100, warn: BASELINE.meteor.warn + 0.35, r: 23, vy: 620 });
  }
  tone(340, 0.14, 'triangle', 0.14, 280);
}
export function targetable(e: Foe) {
  return !e.dead && e.y > -40 && !(e.boss && ['enter', 'return'].includes(e.action));
}
export function nearestEnemy(x: number, y: number) {
  let best = null,
    bd = 1e9;
  for (const e of G.enemies) {
    if (!targetable(e)) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}
export function strongestEnemy() {
  let best = null;
  for (const e of G.enemies) {
    if (!targetable(e)) continue;
    if (!best || e.hp > best.hp) best = e;
  }
  return best;
}
export function spear() {
  const x = random() < 0.5 ? clamp(runHero().x + rnd(-75, 75), 30, W - 30) : rnd(30, W - 30);
  G.hazards.push({ kind: 'spear', skin: region().skin, x, y: -70, warn: 0.45, r: 8, vy: rnd(520, 600) });
}
