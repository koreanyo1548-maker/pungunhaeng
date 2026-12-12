// Hero traits (docs/archive/ability-redesign-plan.md, 3장): on while their hero fights (the run has one hero). Numbers come
// from data/heroes.ts. Also the parts of the basic shot and of hits that 권능 change (홍련화, 그림자 분신).
// (2026-11: the entry skills went with the party of two; 춤추는 칼날, 홍련화, 그림자 분신 and 빛의 창 became 권능.)
// Gameplay rolls (critical hits) use the gameplay stream (rnd); looks use the effect stream.
import { run, runHero } from '../core/run';
import type { Foe } from '../core/state-types';
import { present } from '../core/presentation';
import { G } from '../core/context';
import { rnd } from '../core/math';
import { HEROES } from '../data/heroes';
import type { TraitEffect } from '../data/heroes';
import { TUNE } from '../data/tune';
import { BASELINE } from '../data/baseline';
import type { HeroId } from '../data/roster';
import { D, aoe, clearBullets, fireShot } from './combat';
import { activeHeroId, heroLevel } from './formation';
import { factor, heroGearFactor } from './factors';
import { grimjaOn } from './skill-state';
import { HERO_LOOK, heroR } from '../core/view';

// ---------------------------------------------------------------- traits

/** Whether a hero's trait is on right now: the hero of the run. */
export function traitActive(id: HeroId): boolean {
  return !!G.state && G.mode !== 'title' && activeHeroId() === id;
}
/** The trait's number when it is on, or undefined when it is off. */
export function traitValue(id: HeroId): number | undefined {
  if (!traitActive(id)) return undefined;
  return HEROES[id].trait?.value?.(heroLevel(id));
}
/** The number of the fighting hero's trait when it has this effect (data/heroes.ts TraitEffect), or undefined: the
 *  rules ask by effect, not by hero (2026-12-04, docs/archive/refactor-audit.md 6단계). */
export function traitEffect(effect: TraitEffect): number | undefined {
  if (!G.state || G.mode === 'title') return undefined;
  const id = activeHeroId();
  return HEROES[id].trait?.effect === effect ? traitValue(id) : undefined;
}

/** graze reach multiplier: 묵영's trait, and the 스침 범위 factor (gear) */
export const grazeReach = () => (traitEffect('grazeReach') ?? 1) * (1 + factor('grazePct'));

/** How far 골드 are pulled in from: 0 without a magnet. The 자석 item: BASELINE.magnet.graze × the 스침 거리, raised by
 *  the 자석 범위 factor. (2026-11-30: 황연청's (now 골디나) trait is no longer a magnet.) */
export const magnetReach = () =>
  run().magnet > 0 ? TUNE.grazeRadius * BASELINE.magnet.graze * (1 + factor('magnetPct')) : 0;
/** 한소운: 각성 item duration multiplier. */
export const hyperItemScale = () => 1 + (traitEffect('hyperItem') ?? 0);
/** seconds of a 각성 item: the base × 한소운, + the 각성 시간 factor (gear) */
export const hyperSeconds = (base: number) => base * hyperItemScale() + factor('hyperSeconds');
/** The fighting hero's level, as the run started with it (core/profile.ts levels). */
export const fighterLevel = () => G.state?.meta?.levels?.[activeHeroId()] ?? 1;
/** The attack of the fighting hero: the base attack plus one per level above 1 (docs/combat-stats.md). */
export const heroAttack = () => TUNE.attack + fighterLevel() - 1;
/** Attack bonus in %: the 공격력 factor (아영's trait, gear). */
export function attackBonus() {
  return factor('attackPct');
}

/** Traits that act once, when the hero is set: 철혈's health, 운학's 필살기, and the hero's gear. */
export function applyStartTraits() {
  const s = run(),
    id = s.hero;
  const trait = HEROES[id].trait;
  if (trait?.effect === 'health') {
    const h = s.heroHealth[id];
    h.maxHp = h.hp = 1 + trait.value!(heroLevel(id));
  }
  if (trait?.effect === 'startBombs') s.bombs += trait.value!(heroLevel(id));
  // 최대 체력 and 필살기 from the hero's own gear
  const more = heroGearFactor(id, 'maxHp');
  if (more) {
    const h = s.heroHealth[id];
    h.maxHp += more;
    h.hp += more;
  }
  s.bombs += heroGearFactor(id, 'bombs');
}

/** 골드 a kill drops: one */
export const KILL_COINS = 1;
/** How many coins a kill drops: one, plus the bonus share (매설영's and 골디나's traits, the 골드 획득 factor)
 *  carried between kills. */
export function coinsForKill(): number {
  const bonus = (traitEffect('coinBonus') ?? 0) + factor('coinPct');
  if (!bonus) return KILL_COINS;
  const s = run();
  s.coinFrac = (s.coinFrac ?? 0) + KILL_COINS * bonus;
  const extra = Math.floor(s.coinFrac + 1e-9);
  s.coinFrac -= extra;
  return KILL_COINS + extra;
}

/** 비천: every Nth kill of a combo sends a flying sword at the nearest enemy. A broken combo starts over. */
export function onComboKill() {
  const n = traitEffect('comboSword');
  if (n === undefined || run().combo % n !== 0) return;
  fireShot(runHero().x, runHero().y - 40, 0, D() * 4, {
    kind: 'sword',
    homing: true,
    vy: 760,
    color: HEROES[activeHeroId()].color,
  });
  present.ring(runHero().x, runHero().y - 20, HEROES[activeHeroId()].color, 6, 46, 0.25);
}

// Critical hits: 벨라나's trait (흑익) and gear roll a chance. 필살기 never crits. (홍련화, the 권능 that made every hit critical, was
// removed 2026-12-01.)
/** Damage after a possible critical hit, with its feedback. */
export function critical(e: Foe, damage: number): number {
  if (run().blasting) return damage;
  const chance = factor('critChance');
  if (chance <= 0 || (chance < 1 && rnd(0, 1) >= chance)) return damage;
  // ×2, + the 치명타 피해 factor (gear)
  const mult = 2 + factor('critDamage');
  if (G.time - (run().critLabel ?? -1) > 0.12) {
    run().critLabel = G.time;
    present.label('치명', e.x, e.y - 30, '#ff8fb0', 15);
  }
  return damage * mult;
}

/** 그림자 분신 (a 권능): x offsets of the clones that copy each basic attack while it is on (a 스침 calls them).
 *  56 px (times HERO_LOOK) from the hero as large as it is drawn (core/view.ts heroR): in the perspective view the hero is drawn 1.45×,
 *  so the clones stand 81 px out; at 56 they were hidden inside the hero's picture (2026-12-03). */
export function cloneOffsets(): number[] {
  const d = heroR(56) * HERO_LOOK;
  return grimjaOn() ? [d, -d] : [];
}

/** Extra properties of a basic shot: piercing (목청완's trait, the 관통 factor). */
export function basicShotOptions() {
  const pierce = (traitEffect('pierce') ?? 0) + factor('pierce');
  return { pierceLeft: pierce || undefined };
}
