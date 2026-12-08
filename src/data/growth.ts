// 영웅 성장과 스테이지 (2026-12-08, docs/hero-growth.md). The main stage mode feeds a hero's growth through what a
// run did, each in its own way (사용자: "엽전 이외에 점수나 다른 요소들이 각기의 성장축에 관여하며 확장해서 서로 다른
// 동기부여가 메인 플레이에 들어가게"):
//   - 레벨: the run's 점수 is the experience of the hero who fought it (골드 no longer buys levels);
//   - 한계 돌파: only a boss gives 돌파석; each 돌파 raises the hero's level cap by BREAK_LEVELS past its 성급's;
//   - 스테이지 별: three a stage (클리어, 보스전 무피격, 기준 점수); every few stars a hero piece, outside 뽑기.
// All numbers are first values, set by the user's play.

/** experience from one level to the next */
export const expToNext = (level: number) => 300 + 100 * level;
/** experience a run gives: EXP_PER_REFERENCE for reaching the stage's 기준 점수, more on later stages */
export const EXP_PER_REFERENCE = 1000;
export const stageExpScale = (stage: number) => 1 + 0.2 * (stage - 1);
/** experience for a run's score on a stage whose 기준 점수 is `reference` */
export const runExp = (score: number, stage: number, reference: number) =>
  Math.max(0, Math.round(((EXP_PER_REFERENCE * score) / reference) * stageExpScale(stage)));

// ---- 한계 돌파
export type StoneKind = 'low' | 'high';
export const STONE_NAMES: Record<StoneKind, string> = { low: '하급 돌파석', high: '상급 돌파석' };
/** levels each 돌파 adds to the hero's cap (성급 × 10) */
export const BREAK_LEVELS = 5;
/** each 돌파 in order: which stone, how many, and 골드 */
export const BREAKS: { stone: StoneKind; stones: number; gold: number }[] = [
  { stone: 'low', stones: 3, gold: 500 },
  { stone: 'low', stones: 5, gold: 1000 },
  { stone: 'high', stones: 3, gold: 2000 },
  { stone: 'high', stones: 5, gold: 3000 },
];
export const BREAK_MAX = BREAKS.length;
/** the stone a stage's boss gives: S1 to S3 하급, S4 to S6 상급 */
export const stoneOf = (stage: number): StoneKind => (stage <= 3 ? 'low' : 'high');
/** stones for beating a stage's boss: more the first time */
export const STONE_DROP = { first: 3, again: 1 };

// ---- 스테이지 별
/** the three stars of a stage, in order (a bit each in the save) */
export const STAGE_STARS = [
  { id: 'clear', label: '클리어' },
  { id: 'flawless', label: '보스전 무피격' },
  { id: 'score', label: '기준 점수 달성' },
] as const;
/** rewards for stars gathered over all stages: a random hero piece at each `piece`, piece tickets (a piece of the
 *  hero the player picks) at the last */
export const STAR_REWARDS: { stars: number; pieces?: number; tickets?: number }[] = [
  { stars: 3, pieces: 1 },
  { stars: 6, pieces: 1 },
  { stars: 9, pieces: 1 },
  { stars: 12, pieces: 1 },
  { stars: 15, pieces: 1 },
  { stars: 18, tickets: 3 },
];
