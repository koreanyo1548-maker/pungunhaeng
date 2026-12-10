// Modes (2026-12-09, docs/raid-mode.md). The stage mode is the main one; 요격전 is a second mode on the same run
// skeleton (flight → boss, 권능 결정체, 정예 적, 운석, the result). 사용자: "적이 탄도 쏘고 편대로 움직이고", "밸런스는 S1과
// 동일하게 하고 운석도 사용", "이 모드가 돌파석이 나오는 모드가 될 거야", open from the start; 골드 and experience as a
// stage gives. Its numbers are first values, set by the user's play.
import type { StoneKind } from './growth';

export type ModeId = 'stage' | 'raid' | 'rift';
export const MODE_IDS: readonly ModeId[] = ['stage', 'raid', 'rift'];

export const RAID = {
  name: '요격전',
  /** the stage whose numbers it plays with (enemy health and tiers, length, speed, 운석, the boss): S1 */
  stage: 1,
  /** 돌파석 for beating its boss (every time); none when the run is lost */
  stones: [
    { stone: 'low', n: 3 },
    { stone: 'high', n: 1 },
  ] as { stone: StoneKind; n: number }[],
  /** the formations a wave flies in; `from`: the share of the stage after which it can come */
  formations: [
    { kind: 'v', from: 0, weight: 3 },
    { kind: 'sweep', from: 0, weight: 3 },
    { kind: 'snake', from: 0.15, weight: 2 },
    { kind: 'dive', from: 0.3, weight: 2 },
  ] as const,
  /** a wave's shooters: how many (not a 보물상자), the seconds before each fires once (from when it is in range),
   *  where it may fire (from y `from` until `clear` px before the hero's line), how much faster than the rows the
   *  shot comes, the most it turns sideways (px/s), and its radius */
  gun: { shooters: 2, delay: [0.15, 0.9], from: 20, clear: 300, speed: 260, maxVx: 240, r: 11 },
  /** the 정예 적 fires a fan of `n` shots `spread` px apart at the hero every `every` seconds while it is in range */
  eliteGun: { every: 2.4, n: 3, spread: 70, first: 1.2 },
};
export type FormationKind = (typeof RAID.formations)[number]['kind'];

// 균열 (2026-12-10, docs/rift-mode.md): the roguelike mode. 사용자: "찐 로그라이크로 정예적이랑 일반적, 요격전을 활용",
// "영웅 레벨과 장비는 반영하지 않고", 체력은 1, "웨이브는 시간 제한 ... 시간 제한이 끝나면 화면 위쪽에서 움직이다가 편대
// 움직임으로 영웅쪽으로 내려오고 지나가는 거지", "버프 적 능력은 그냥 판내 영구성장", "적도 점점 많아지고 탄막도 더 자주",
// "보스도 그만큼 세고", 보상은 클리어하면 영웅 조각 1개. Every number is a first value, set by the user's play.
/** what a buff carrier gives when it is killed, for the rest of the run: 공격력 added, 공격력 multiplied, 공격 속도
 *  added (in shares of the base: 0.15 is +15%) */
export type RiftBuffKind = 'atkAdd' | 'atkMul' | 'rateAdd' | 'lines' | 'pierce' | 'size';
export interface RiftBuff {
  kind: RiftBuffKind;
  value: number;
}
/** a wave's formation: a block sliding side to side, a V swaying, a ring turning */
export type SwarmKind = 'block' | 'v' | 'ring';
export const RIFT = {
  name: '균열',
  /** the stage whose sky, boss (안식의 모르나) and boss patterns it uses */
  stage: 1,
  waves: 10,
  /** seconds a wave hovers before it charges */
  waveTime: 20,
  /** seconds before the first wave (the banner), and between waves (the 권능 choice opens in it) */
  firstGap: 2.2,
  gap: 1.4,
  /** how large its enemies are drawn and touched, against a stage's bat */
  look: 0.6,
  /** enemies in wave w (10 → 28) */
  count: (w: number) => Math.min(28, 8 + 2 * w),
  /** a common enemy's health on wave w (12, 21, 37, 64, 112, 197, 345, 603, 1,055, 1,847); a `tough` share of them
   *  has `mult` times as much */
  health: (w: number) => Math.round(12 * 1.75 ** (w - 1)),
  tough: { share: 0.25, mult: 2.5 },
  /** 정예 waves: one 정예 at the back of the formation, `health` times a common enemy's; killing it gives `buff` */
  champion: { waves: [3, 6, 9], health: 14, look: 1.2, buff: { kind: 'atkMul', value: 1.5 } as RiftBuff },
  /** buff carriers in wave w (2 → 5); they stand where it is dangerous to reach (the back of the formation and its
   *  ends), and each flees off the top `flee.after` s into the wave (plus up to `flee.spread` s), unless killed first */
  carriers: (w: number) => 2 + Math.floor(w / 3),
  flee: { after: 6, spread: 3, speed: 240 },
  /** the buffs a carrier may hold: weight, the first wave it comes on, its value on wave w. 갈래, 관통 and 탄 크기 change
   *  the shot itself, so growing shows (2026-12-10 사용자: "적용해보자", 성장이 숫자로만 보인다) */
  // (multiplied buffs are few: a run that takes every buff grows about 80 → 20,000 전투력 before 갈래)
  buffs: [
    { kind: 'atkAdd', weight: 5, from: 1, value: (w: number) => 2 + w },
    { kind: 'rateAdd', weight: 3, from: 1, value: () => 0.15 },
    { kind: 'size', weight: 2, from: 1, value: () => 0.25 },
    { kind: 'lines', weight: 2, from: 2, value: () => 1 },
    { kind: 'pierce', weight: 2, from: 2, value: () => 1 },
    { kind: 'atkMul', weight: 1, from: 3, value: () => 1.2 },
    { kind: 'rateAdd', weight: 1, from: 5, value: () => 0.5 },
  ] as { kind: RiftBuffKind; weight: number; from: number; value: (w: number) => number }[],
  /** the hero's shot in 균열: up to `maxLines` 갈래 fanned `step` rad apart (each a whole basic shot), through up to
   *  `maxPierce` enemies, up to `maxSize` times as wide (drawn larger by `art` of what it gains, so 갈래 stay apart) */
  shot: { maxLines: 7, step: 0.15, maxPierce: 4, maxSize: 2, art: 0.6 },
  /** while it hovers, one of the wave fires an aimed shot every `every(w)` s (1.75 → 0.45), a fan of `fan` from wave
   *  `fanFrom`; the 정예 a fan every `championEvery` s; shots come `speed` px/s */
  gun: {
    every: (w: number) => Math.max(0.45, 1.9 - 0.15 * w),
    speed: 300,
    fanFrom: 4,
    championEvery: 2.2,
    fan: 3,
    spread: 70,
  },
  /** from wave `from`, one of the wave (two from wave `twoFrom`) breaks off every `every(w)` s (3.25 → 1.5): it shakes
   *  for `windup` s, then dives at where the hero is at `speed(w)` px/s and is gone past the bottom */
  dive: {
    from: 2,
    twoFrom: 7,
    every: (w: number) => Math.max(1.5, 3.75 - 0.25 * w),
    windup: 0.45,
    speed: (w: number) => 320 + 15 * w,
  },
  /** the charge: the formation comes down at `speed(w)` px/s (250 → 430), bending toward where the hero was */
  charge: { speed: (w: number) => 230 + 20 * w },
  /** attack speed counts up to this many times the base; past it, the rest adds to the damage */
  rateCap: 3,
  /** the boss's health (the S1 boss is 2,400) */
  bossHealth: 250000,
};
