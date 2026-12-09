// Modes (2026-12-09, docs/raid-mode.md). The stage mode is the main one; 요격전 is a second mode on the same run
// skeleton (flight → boss, 권능 결정체, 정예 적, 운석, the result). 사용자: "적이 탄도 쏘고 편대로 움직이고", "밸런스는 S1과
// 동일하게 하고 운석도 사용", "이 모드가 돌파석이 나오는 모드가 될 거야", open from the start; 골드 and experience as a
// stage gives. Its numbers are first values, set by the user's play.
import type { StoneKind } from './growth';

export type ModeId = 'stage' | 'raid';
export const MODE_IDS: readonly ModeId[] = ['stage', 'raid'];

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
