// 판 끝의 영웅 성장 (2026-12-08, docs/hero-growth.md): what a stage run gives besides 골드, worked out at the end of
// the run (app/flow.ts end) and kept in the profile.
//   - experience for the run's hero from the run's 점수 (data/growth.ts runExp), even when the run is lost;
//   - the stage's stars: 클리어, 보스전 무피격, 기준 점수 달성.
// (2026-12-09, 사용자: a boss no longer gives 돌파석, and stars no longer give hero pieces or 조각권.)
import { earnStars, gainExp, stageStarsOf } from '../core/profile';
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
};

export function settleGrowth(r: {
  hero: HeroId;
  stage: number;
  score: number;
  victory: boolean;
  bossHits: number;
}): RunGrowth {
  const exp = runExp(r.score, r.stage, referenceScore(r.stage)),
    levels = gainExp(r.hero, exp),
    fresh = earnStars(r.stage, [r.victory, r.victory && r.bossHits === 0, r.score >= referenceScore(r.stage)]);
  return { hero: r.hero, exp, levels, stars: stageStarsOf(r.stage), fresh };
}
