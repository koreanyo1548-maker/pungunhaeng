// 영웅 성장과 스테이지 (2026-12-08, docs/hero-growth.md). The main stage mode feeds a hero's growth through what a
// run did, each in its own way (사용자: "엽전 이외에 점수나 다른 요소들이 각기의 성장축에 관여하며 확장해서 서로 다른
// 동기부여가 메인 플레이에 들어가게"):
//   - 레벨: the run's 점수 is the experience of the hero who fought it (골드 no longer buys levels);
//   - 한계 돌파: 돌파석 and 골드; each 돌파 raises the hero's level cap by BREAK_LEVELS past its 성급's;
//   - 스테이지 별: three a stage (클리어, 보스전 무피격, 기준 점수), a record of how well it was played.
// (2026-12-09, 사용자: "스테이지 보상으로 돌파석이랑 영웅 조각 주는 건 빼자": a boss no longer gives 돌파석, and stars no
//  longer give hero pieces or 조각권. Since then 돌파석 are bought in the 상점, data/shop.ts.)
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

// ---- 스테이지 별
/** the three stars of a stage, in order (a bit each in the save) */
export const STAGE_STARS = [
  { id: 'clear', label: '클리어' },
  { id: 'flawless', label: '보스전 무피격' },
  { id: 'score', label: '기준 점수 달성' },
] as const;
