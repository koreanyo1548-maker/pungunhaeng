// 판 끝의 영웅 성장 (2026-12-08, docs/hero-growth.md): what a stage run gives besides 골드, worked out at the end of
// the run (app/flow.ts end) and kept in the profile.
//   - experience for the run's hero from the run's 점수 (data/growth.ts runExp), even when the run is lost;
//   - the stage's stars: 클리어, 보스전 무피격, 기준 점수 달성.
// (2026-12-09, 사용자: a stage's boss no longer gives 돌파석, and stars no longer give hero pieces or 조각권.)
// 요격전 (data/modes.ts, docs/raid-mode.md) has no stars: beating its boss gives 돌파석 (RAID.stones) instead.
import { earnStars, gainExp, profile, stageStarsOf } from '../core/profile';
import { RAID } from '../data/modes';
import type { ModeId } from '../data/modes';
import type { StoneKind } from '../data/growth';
import type { HeroId } from '../data/meta';
import { runExp } from '../data/growth';
import { referenceScore } from './score';

export type RunGrowth = {
  hero: HeroId;
  exp: number;
  levels: { from: number; to: number };
  /** the stage's stars now, and which are new */
  stars: boolean[];
  fresh: number[];
  /** 요격전: the 돌파석 won (none when lost) */
  stones: { stone: StoneKind; n: number }[];
};

export function settleGrowth(r: {
  hero: HeroId;
  stage: number;
  score: number;
  victory: boolean;
  bossHits: number;
  mode?: ModeId;
}): RunGrowth {
  const exp = runExp(r.score, r.stage, referenceScore(r.stage)),
    levels = gainExp(r.hero, exp);
  if (r.mode === 'raid') {
    const stones = r.victory ? RAID.stones.map(s => ({ ...s })) : [];
    for (const s of stones) profile.stones[s.stone] += s.n;
    return { hero: r.hero, exp, levels, stars: [], fresh: [], stones };
  }
  const fresh = earnStars(r.stage, [r.victory, r.victory && r.bossHits === 0, r.score >= referenceScore(r.stage)]);
  return { hero: r.hero, exp, levels, stars: stageStarsOf(r.stage), fresh, stones: [] };
}
