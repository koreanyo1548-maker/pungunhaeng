import type { BossPattern } from '../core/state-types';
// Stages: one boss per stage, opened in order (docs/archive/ability-redesign-plan.md, 4.1). A run is one stage: the
// party runs `distance` metres through the stage's background, then its boss comes.
// `world` picks the background and how the hero is drawn (0 베일우드 숲, 1 대숲, 2 운해). Movement is left-right on
// every stage; the free up-down flight of 운해 is kept in the code but off (TUNE.freeFlight).
// `terrain` keeps each place's own rule: rock (바위, not on S1), bamboo (죽창), cloud (느린 줄).
import { stageLength } from './baseline';

export const MORNA_TYPE = 9;
export const MORNA_POSE = { idle: 0, strike: 1, toll: 2, dive: 3 } as const;

export interface Stage {
  name: string;
  boss: string;
  /** boss art and pattern set: 6 강철 고행자 발도르, 7 진홍 여제 베스페린, 8 심마, 9 안식의 모르나 */
  type: number;
  color: string;
  terrain: 'rock' | 'bamboo' | 'cloud' | 'gate';
  world: 0 | 1 | 2;
  skin?: string;
  hint: string;
  patterns: BossPattern[];
  /** metres to run before the boss comes (data/baseline.ts `stageLength`: about 3 minutes with 각성) */
  distance: number;
  /** enemy health × this (the tier ladder's health; not the boss, not the 정예 적's hits). 2026-12-01: S1 half,
   *  S2 20% above S1; 2026-12-09: S1 0.75 (now above S2's 0.6, whose rows come faster) */
  health?: number;
  /** 죽창 (bamboo terrain): seconds between two, at random in this range (default 0.5 to 0.85). 2026-12-01: S2 five
   *  times as far apart (80% fewer) */
  spearGap?: [number, number];
  // (2026-12-04, docs/archive/refactor-audit.md 6단계: these were `stage === 1` / `stage >= 3` checks in the rules)
  /** rows come down at BASELINE.s1Descent and speed up gently (systems/ladder.ts descentFactor) */
  gentleRows?: true;
  /** no 바위 even on rocky ground */
  noRocks?: true;
  /** a 운석 comes alone (elsewhere a second one on the far side) */
  singleMeteor?: true;
  /** rows sway left and right as they come */
  rowSway?: true;
}

/** Enemy health comes from the tier ladder (data/baseline.ts `tierHealth`, systems/ladder.ts): the same tiers on
 *  every stage for now; per-stage reference growth comes later (docs/archive/balance-baseline.md). */

export const STAGES: Stage[] = [
  {
    name: '베일우드 숲',
    boss: '안식의 모르나',
    type: MORNA_TYPE,
    color: '#ffc179',
    terrain: 'rock',
    world: 0,
    hint: '',
    // The bell's great toll calls the existing line of falling stones.
    patterns: ['fan', 'rockfall', 'dive', 'lanes'],
    distance: stageLength(1),
    // (2026-12-09 사용자: "아차의 실수의 느낌" only; ×0.5 → ×0.75 so that a hero short of growth fails late rows too,
    // docs/archive/balance-baseline.md 4-2)
    health: 0.75,
    gentleRows: true,
    noRocks: true,
    singleMeteor: true,
  },
  {
    name: '브라이어 협곡',
    boss: '강철 고행자 발도르',
    type: 6,
    color: '#9fe5dd',
    terrain: 'bamboo',
    world: 1,
    hint: '',
    patterns: ['lanes', 'fan', 'dive'],
    distance: stageLength(2),
    health: 0.6,
    spearGap: [2.5, 4.25],
  },
  {
    name: '몰락한 성소',
    boss: '진홍 여제 베스페린',
    type: 7,
    color: '#f6bc83',
    terrain: 'cloud',
    world: 0,
    hint: '',
    patterns: ['dive', 'lanes', 'fan'],
    distance: stageLength(3),
    rowSway: true,
  },
  {
    name: '에테르 군도',
    boss: '안식의 모르나',
    type: MORNA_TYPE,
    color: '#ffc179',
    terrain: 'rock',
    world: 2,
    hint: '',
    patterns: ['fan', 'rockfall', 'dive', 'lanes'],
    distance: stageLength(4),
    rowSway: true,
  },
  {
    name: '폭풍 첨탑',
    boss: '강철 고행자 발도르',
    type: 6,
    color: '#9fe5dd',
    terrain: 'bamboo',
    skin: 'wind',
    world: 2,
    hint: '',
    patterns: ['lanes', 'fan', 'dive'],
    distance: stageLength(5),
    rowSway: true,
  },
  {
    name: '녹턴 성',
    boss: '진홍 여제 베스페린',
    type: 7,
    color: '#f6bc83',
    terrain: 'cloud',
    world: 2,
    hint: '',
    patterns: ['dive', 'lanes', 'fan'],
    distance: stageLength(6),
    rowSway: true,
  },
];
export const STAGE_COUNT = STAGES.length;

/** 심마 (검총): out of the stages for now, kept for the special stage it will become (scenes/final-gate.ts). */
export const SIMMA = {
  name: '검총',
  boss: '심마',
  type: 8,
  color: '#c9a6ff',
  terrain: 'gate',
  world: 1,
  hint: '칼들의 무덤 · 지나온 인연이 모인다',
  patterns: ['fan', 'lanes', 'dive'],
  intro: '꽂힌 칼들 사이에 그대의 그림자, 심마(心魔)가 서 있다. 지나온 길에서 맺은 인연이 이곳에 모인다.',
  enter: '검총으로 들어선다',
};
