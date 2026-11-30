// 필살기 (2026-11-30, docs/resonance-plan.md 7장): each hero's own, one thing each, so it combines with traits, gear
// and 공명 기술 instead of carrying a finished combination. The count is what the run starts with (one, + 운학's
// trait and gear); there is no charge. Numbers are provisional (docs/workflow.md 8장).
// This file imports nothing, so any module can read it.

export type BlastKind = 'clear' | 'timestop' | 'gold' | 'volley';

export const BLASTS: Record<BlastKind, { name: string; desc: string }> = {
  /** the first 필살기: every enemy and 운석 on screen is gone, the boss takes a big hit, 1.5 s of invulnerability */
  clear: { name: '광역', desc: '화면의 적과 운석을 모두 없앤다 · 보스에게 큰 피해 · 1.5초 무적' },
  timestop: { name: '타임 스톱', desc: '5초 동안 적·운석·보스가 멈춘다' },
  gold: { name: '엽전 비', desc: '하늘에서 엽전 50개가 쏟아진다' },
  volley: { name: '유도 다발', desc: '3초 동안 유도 비검을 1초에 20발 쏜다 (기본 공격 위력)' },
};
/** seconds the enemies, 운석 and the boss stand still */
export const TIME_STOP_SECONDS = 5;
/** 엽전 that rain down */
export const GOLD_RAIN = 50;
/** seconds of homing swords, and how many a second */
export const VOLLEY = { seconds: 3, perSecond: 20 };
