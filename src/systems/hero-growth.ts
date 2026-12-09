// 판 끝의 영웅 성장 (2026-12-08, docs/hero-growth.md): what a stage run gives besides 골드, worked out at the end of
// the run (app/flow.ts end) and kept in the profile.
//   - experience for the run's hero from the run's 점수 (data/growth.ts runExp), even when the run is lost;
//   - 돌파석 for beating the stage's boss (more the first time);
//   - the stage's stars: 클리어, 보스전 무피격, 기준 점수 달성; and the star rewards they reach.
import { addStones, earnStars, gainExp, stageStarsOf } from '../core/profile';
import type { HeroId } from '../data/meta';
import { STONE_DROP, runExp, stoneOf } from '../data/growth';
import type { StoneKind } from '../data/growth';
import { referenceScore } from './score';

export type RunGrowth = {
  hero: HeroId;
  exp: number;
  levels: { from: number; to: number };
  stones: { kind: StoneKind; n: number } | null;
  /** the stage's stars now, and which are new */
  stars: boolean[];
  fresh: number[];
  /** star rewards reached: hero pieces given, piece tickets given */
  pieces: HeroId[];
  tickets: number;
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
    // the first clear: the stage's 클리어 star was not earned before
    first = r.victory && !stageStarsOf(r.stage)[0];
  let stones: RunGrowth['stones'] = null;
  if (r.victory) {
    stones = { kind: stoneOf(r.stage), n: first ? STONE_DROP.first : STONE_DROP.again };
    addStones(stones.kind, stones.n);
  }
  const won = [r.victory, r.victory && r.bossHits === 0, r.score >= referenceScore(r.stage)],
    { fresh, gave } = earnStars(r.stage, won);
  return {
    hero: r.hero,
    exp,
    levels,
    stones,
    stars: stageStarsOf(r.stage),
    fresh,
    pieces: gave.pieces,
    tickets: gave.tickets,
  };
}
