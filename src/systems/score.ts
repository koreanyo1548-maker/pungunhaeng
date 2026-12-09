// Score and the end-of-run bonuses (docs/combat-stats.md).
// - 점수 두 배 (an in-play item): while it runs, every score gained counts twice (the clear bonus does not).
// - 기준 점수: the average score of the reference growth (Lv1, no in-run skills) on a stage, measured with the
//   invincible bot (BASELINE.referenceScore, before 공명). A run's share of it sets the 골드 bonus.
// - 정산: reaching 100/150/200% of the 기준 점수 adds 10/20/30% to the 골드 banked (ACHIEVE_TIERS).
//   (2026-11: the 정 score bonus and the 사 골드 bonus were removed with 정·사.)
import { run } from '../core/run';
import { G } from '../core/context';
import { BASELINE, runSpeed, stageDifficulty } from '../data/baseline';

/** the 연속 처치 multiplier of the `combo`-th kill in a chain: ×1, +1 every 10 kills, at most ×5 */
export const comboMult = (combo: number) => Math.min(5, 1 + Math.floor(combo / 10));
/** points for a kill of an enemy of this rank, before multipliers */
export const killScore = (rank: number) => 100 + rank * 65;
export const ROW_CLEAR_SCORE = 500;
export const COIN_SCORE = 10;
/** score per second of running */
export const RUN_SCORE = 8;
export const VICTORY_SCORE = 20000;
export const bossScore = (stage: number) => 5000 + stage * 1000;
/** 골드 bonus for the share of the 기준 점수 reached: the highest tier met counts */
export const ACHIEVE_TIERS = [
  { share: 2, bonus: 0.3 },
  { share: 1.5, bonus: 0.2 },
  { share: 1, bonus: 0.1 },
];
/** 기준 점수 of a stage (data/baseline.ts) */
export const referenceScore = (stage: number) => BASELINE.referenceScore[stage - 1];

/** the row gap (seconds) at this distance into a stage of `length` metres: BASELINE.rowGap, evenly by progress */
export function rowGap(metres: number, length: number) {
  const f = Math.min(1, Math.max(0, metres / length)),
    g = BASELINE.rowGap;
  return g.start + (g.end - g.start) * f;
}
export { runSpeed, stageDifficulty };

/** Adds score; 점수 두 배 doubles it while it runs. */
export function addScore(points: number) {
  run().score += points * (run().double > 0 ? 2 : 1);
}

/** The end-of-run bonus for a score on a stage. */
export function runBonus(score: number, stage: number) {
  const max = referenceScore(stage),
    share = score / max,
    tier = ACHIEVE_TIERS.find(t => share >= t.share)?.bonus ?? 0;
  return {
    max,
    share,
    /** 골드 bonus for the share reached */
    tier,
    /** final 골드 bonus from the share reached */
    coinBonus: tier,
  };
}
