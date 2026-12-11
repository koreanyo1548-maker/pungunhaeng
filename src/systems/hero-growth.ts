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
import { PIECES_MAX, PLAYABLE_HEROES } from '../data/meta';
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
  /** 균열: the hero piece won for beating its boss (null: every hero is at the last 성급; none when lost) */
  piece?: { hero: HeroId; joined: boolean } | null;
};

export function settleGrowth(r: {
  hero: HeroId;
  stage: number;
  score: number;
  victory: boolean;
  bossHits: number;
  mode?: ModeId;
}): RunGrowth {
  // 균열 (data/modes.ts RIFT): no experience; beating its boss gives one piece of a random hero not at the last 성급
  // (a hero not yet joined joins). The roll is after the run (Math.random), as the 상점's are, never the run's stream.
  if (r.mode === 'rift') {
    const level = { from: profile.levels[r.hero] ?? 1, to: profile.levels[r.hero] ?? 1 };
    return {
      hero: r.hero,
      exp: 0,
      levels: level,
      stars: [],
      fresh: [],
      stones: [],
      piece: r.victory ? winPiece() : undefined,
    };
  }
  const exp = runExp(r.score, r.stage, referenceScore(r.stage)),
    levels = gainExp(r.hero, exp);
  // (조준전 gives 요격전's 돌파석: data/modes.ts AIM.stones)
  if (r.mode === 'raid' || r.mode === 'aim') {
    const stones = r.victory ? RAID.stones.map(s => ({ ...s })) : [];
    for (const s of stones) profile.stones[s.stone] += s.n;
    return { hero: r.hero, exp, levels, stars: [], fresh: [], stones };
  }
  const fresh = earnStars(r.stage, [r.victory, r.victory && r.bossHits === 0, r.score >= referenceScore(r.stage)]);
  return { hero: r.hero, exp, levels, stars: stageStarsOf(r.stage), fresh, stones: [] };
}

/** one piece of a random hero not at the last 성급 (null when there is none) */
function winPiece(): { hero: HeroId; joined: boolean } | null {
  const open = PLAYABLE_HEROES.filter(id => profile.heroes[id] < PIECES_MAX);
  if (!open.length) return null;
  const hero = open[Math.floor(Math.random() * open.length)],
    joined = profile.heroes[hero] === 0;
  profile.heroes[hero]++;
  return { hero, joined };
}
