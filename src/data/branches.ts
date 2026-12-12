// Colours and seals of the old skill families. They only colour skills now: rewards no longer depend
// on a family (docs/archive/ability-redesign-plan.md, 4.5).
/** a 권능's or 인연's colour group */
export type BranchId = keyof typeof BR;
export const BR = {
  yu: { name: '회피', hanja: '柔', color: '#7fe6cf' },
  gang: { name: '공격', hanja: '剛', color: '#ff8f6e' },
  gi: { name: '필살', hanja: '氣', color: '#ffd77a' },
  art: { name: '보스', hanja: '偸', color: '#e9c3ff' },
};
/** What the run counts (systems/stats.ts; they were the 공명의 조짐 conditions until 2026-11-30). */
export const COND = {
  graze: { br: 'yu', label: '스침 (적·운석 곁)' },
  step: { br: 'yu', label: '좌우 전환 (빠르게)' },
  nearKill: { br: 'gang', label: '근접 처치 (근접 ×3 거리)' },
  rowClear: { br: 'gang', label: '한 줄 전멸' },
  combo: { br: 'gang', label: '연속 처치' },
  /** counted for the stats (the passers-by's 의뢰 used it before 공명) */
  kills: { br: 'gang', label: '적 처치' },
  coins: { br: 'gi', label: '골드 획득' },
};
