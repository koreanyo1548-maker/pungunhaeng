import { runHero } from '../core/run';
import type { BranchId } from './branches';
import { bossR, enemyR, heroR } from '../core/view';
import { G } from '../core/context';
import { BR } from './branches';
import { strongestEnemy, hitEnemy } from '../entities/enemies';
import { D, aoe, column, fan, fireShot } from '../systems/combat';
import { EOGEOM_CYCLE, GRIMJA, eogeomOn, eogeomOut, grimjaOut } from '../systems/skill-state';
import { visualSkill } from '../core/skill-context';

// 권능 (2026-11, docs/resonance-plan.md; called 공명 기술 until 2026-11-30): what the protagonist passes on to the
// daughter in a run. A 권능 결정체 (systems/crystal.ts) offers three of these (a new one, or the next level of one held); a run holds SKILL_SLOTS of them, each up to
// SKILL_LEVEL_MAX. Each grows along one way (`axis`): projectiles, power, reach, cooldown or time on.
// They came from the 인연 skills (비전 화살, 추적 혜성, 칼날 폭풍, 환영검, 대지 분쇄, 마왕의 진노) and the old entry skills of 비천,
// 묵영 and 목청완 (춤추는 칼날, 그림자 분신, 빛의 창), which went with the party (편대). 홍련화 was removed 2026-12-01.
// What sets each off (2026-12-01, the user's list): most fire on their own every few seconds (환영검, 추적 혜성,
// 칼날 폭풍, 빛의 창, 춤추는 칼날's cycle); 비전 화살 on a sideways step, 그림자 분신 on a 스침, 대지 분쇄 when a basic shot hits inside
// the 근접 ×3 line, 마왕의 진노 on every 10th kill of a 연속 처치.
// All numbers are provisional (docs/workflow.md 8장: balance is set by play). D() is one basic shot's damage.
// (The 인연 skills not kept — 회춘단, 유수파, 철갑공, 만천화우, 의협난도, 검우 — were removed with the 인연 levels.)

export const SKILL_IDS = [
  'gitan',
  'taeguk',
  'art_dobeop',
  'janyoung',
  'bungsan',
  'art_cheonma',
  'eogeom',
  'grimja',
  'gwanchang',
] as const;
export type SkillId = (typeof SKILL_IDS)[number];
/** skills a run can hold, and the highest level of one */
export const SKILL_SLOTS = 3;
export const SKILL_LEVEL_MAX = 3;

export type SkillAxis = '발사체' | '공격력' | '범위' | '쿨타임' | '지속 시간';
export interface SkillDef {
  name: string;
  /** only colours the skill (chip, callout) */
  br: BranchId;
  axis: SkillAxis;
  /** tick: every `cd`; graze, step, nearHit, combo: on that event (core/events.ts), at most once a `cd`;
   *  aura: every frame while the stage fights */
  trig: 'tick' | 'graze' | 'step' | 'nearHit' | 'combo' | 'aura';
  /** seconds between two uses at a level */
  cd?: (L: number) => number;
  fx?: (d: any, L: number, s: { angle?: number; until?: number }) => void;
  /** what it does at a level (1 to SKILL_LEVEL_MAX) */
  effect: (L: number) => string;
  /** it stays on for a while (its chip stays lit): whether a held one is on now */
  isOn?: (s: { clock?: number; until?: number }) => boolean;
  /** it has its own animation when it fires (no generic cue over the hero) */
  ownCue?: true;
  /** it does nothing without an enemy to strike (no chip light, no callout then) */
  needsTarget?: true;
}

/** a level's value (L is 1 to SKILL_LEVEL_MAX) */
const at = <T>(list: readonly T[], L: number) => list[Math.max(1, Math.min(list.length, L)) - 1];
const pct = (n: number) => Math.round(n * 100) + '%';

// ---- per-level numbers (provisional)
const GITAN = { shots: [2, 3, 4], power: 2, gap: 0.6 };
const TAEGUK = { power: [4, 6, 8], every: 1.5 };
const DOBEOP = { blades: [5, 7, 9], power: 1.7, every: 1.2, spread: 0.12 };
const JANYOUNG = { shots: 2, power: [2, 3, 4], every: 1 };
const BUNGSAN = { radius: [80, 100, 120], power: 5, gap: 1 };
const CHEONMA = { kills: 10, power: [9, 13, 18] };
const EOGEOM = { swords: [3, 4, 5], power: 1.4, radius: 62, again: 0.22 };
const GWANCHANG = { every: [1.2, 0.8, 0.6], power: 4.8 };

/** 춤추는 칼날: where the swords circling the hero are now (`angle` turns with time) */
export function swordPositions(L: number, angle: number) {
  const n = at(EOGEOM.swords, L);
  return Array.from({ length: n }, (_, i) => {
    const a = angle + (i * Math.PI * 2) / n;
    return {
      x: runHero().x + Math.cos(a) * EOGEOM.radius,
      y: runHero().y - 10 + Math.sin(a) * EOGEOM.radius,
      a,
    };
  });
}

export const SKILLS: Record<SkillId, SkillDef> = {
  gitan: {
    name: '비전 화살',
    br: 'gi',
    axis: '발사체',
    trig: 'step',
    cd: () => GITAN.gap,
    effect: L =>
      `좌우로 움직일 때 추적 비전 화살 ${at(GITAN.shots, L)}발 · 위력 ${pct(GITAN.power)} (${GITAN.gap}초에 한 번)`,
    fx: (_, L) => {
      const n = at(GITAN.shots, L);
      for (let i = 0; i < n; i++)
        fireShot(runHero().x, runHero().y - 30, (i - (n - 1) / 2) * 160, D() * GITAN.power, {
          kind: 'orb',
          color: BR.gi.color,
          homing: true,
          vy: 650,
        });
    },
  },
  taeguk: {
    name: '추적 혜성',
    br: 'yu',
    axis: '공격력',
    trig: 'tick',
    cd: () => TAEGUK.every,
    effect: L => `${TAEGUK.every}초마다 큰 추적탄 · 위력 ${pct(at(TAEGUK.power, L))}`,
    fx: (_, L) =>
      fireShot(runHero().x, runHero().y - 30, 0, D() * at(TAEGUK.power, L), {
        kind: 'orb',
        color: BR.yu.color,
        homing: true,
        vy: 700,
      }),
  },
  art_dobeop: {
    name: '칼날 폭풍',
    br: 'art',
    axis: '발사체',
    trig: 'tick',
    cd: () => DOBEOP.every,
    effect: L => `${DOBEOP.every}초마다 ${at(DOBEOP.blades, L)}방향 칼날 파동 · 위력 ${pct(DOBEOP.power)}`,
    fx: (_, L) => fan(at(DOBEOP.blades, L), DOBEOP.spread, D() * DOBEOP.power, '#ffc179', 'knife', 'dobeop'),
  },
  janyoung: {
    name: '환영검',
    br: 'yu',
    axis: '공격력',
    trig: 'tick',
    cd: () => JANYOUNG.every,
    effect: L => `${JANYOUNG.every}초마다 정면 환영 칼날 ${JANYOUNG.shots}발 · 위력 ${pct(at(JANYOUNG.power, L))}`,
    fx: (_, L) => {
      const n = JANYOUNG.shots;
      for (let i = 0; i < n; i++)
        fireShot(runHero().x + (i - (n - 1) / 2) * 12, runHero().y - 25, 0, D() * at(JANYOUNG.power, L), {
          kind: 'qi',
          color: BR.yu.color,
        });
    },
  },
  bungsan: {
    ownCue: true,
    name: '대지 분쇄',
    br: 'gang',
    axis: '범위',
    trig: 'nearHit',
    cd: () => BUNGSAN.gap,
    effect: L =>
      `근접 ×3 거리 안의 적을 맞히면 그 자리에 충격파 · 반경 ${at(BUNGSAN.radius, L)} · 위력 ${pct(BUNGSAN.power)} (${BUNGSAN.gap}초에 한 번)`,
    fx: (d, L) => aoe(d.e.x, d.e.y, at(BUNGSAN.radius, L), D() * BUNGSAN.power, BR.gang.color),
  },
  art_cheonma: {
    ownCue: true,
    needsTarget: true,
    name: '마왕의 진노',
    br: 'art',
    axis: '공격력',
    trig: 'combo',
    effect: L =>
      `연속 처치 ${CHEONMA.kills}회마다 가장 강한 적의 세로줄에 흑염 기둥 · 위력 ${pct(at(CHEONMA.power, L))}`,
    fx: (_, L) => {
      const e = strongestEnemy();
      if (e) column(e.x, D() * at(CHEONMA.power, L), '#f6bc83', 36, 'cheonma');
    },
  },
  eogeom: {
    isOn: eogeomOut,
    name: '춤추는 칼날',
    br: 'yu',
    axis: '발사체',
    trig: 'aura',
    effect: L =>
      `${EOGEOM_CYCLE.every}초마다 ${EOGEOM_CYCLE.on}초 동안 마검 ${at(EOGEOM.swords, L)}자루가 주위를 돌며 닿는 적을 벤다 · 위력 ${pct(EOGEOM.power)}`,
    fx: (dt: number, L, s) => {
      s.angle = (s.angle ?? 0) + dt * 4.2;
      if (!eogeomOn()) return;
      for (const p of swordPositions(L, s.angle))
        for (const e of [...G.enemies]) {
          if (e.dead || (e.orbHit || 0) > G.time) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) < (e.boss ? bossR(60) : enemyR(e)) + heroR(10)) {
            e.orbHit = G.time + EOGEOM.again;
            hitEnemy(e, D() * EOGEOM.power, visualSkill);
          }
        }
    },
  },
  grimja: {
    isOn: grimjaOut,
    name: '그림자 분신',
    br: 'yu',
    axis: '지속 시간',
    trig: 'graze',
    cd: () => GRIMJA.cd,
    effect: L => `스칠 때 ${at(GRIMJA.on, L)}초 동안 분신 2개가 기본 공격을 따라 쏜다 (다시 쓰기까지 ${GRIMJA.cd}초)`,
    fx: (_, L, s) => {
      s.until = G.time + at(GRIMJA.on, L);
    },
  },
  gwanchang: {
    name: '빛의 창',
    br: 'gang',
    axis: '쿨타임',
    trig: 'tick',
    cd: L => at(GWANCHANG.every, L),
    effect: L => `${at(GWANCHANG.every, L)}초마다 정면으로 빛의 창 · 위력 ${pct(GWANCHANG.power)}`,
    fx: () =>
      fireShot(runHero().x, runHero().y - 42, 0, D() * GWANCHANG.power, {
        kind: 'gang',
        pierce: true,
        w: 16,
        vy: 1100,
        color: '#e8ae88',
      }),
  },
};

/** A skill's period or cooldown in seconds at a level. */
export const cooldown = (d: SkillDef, L: number) => d.cd?.(L) ?? 0;

/** A skill's 효과 line at a level (1 to SKILL_LEVEL_MAX). */
export function skillEffect(id: SkillId, level: number): string {
  return SKILLS[id].effect(level);
}
