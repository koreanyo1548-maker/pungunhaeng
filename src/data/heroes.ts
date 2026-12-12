import type { FactorId } from './factors';
import type { HeroArt, HeroId } from './roster';
import type { BlastKind } from './blasts';

// Each hero has a 필살기 (data/blasts.ts) and maybe a trait, on while that hero fights (one hero a run). `L` is the hero's 성급 minus one, 0 (★1) to
// 4 (★5). The numbers the game uses live here (`value`) so the text and the effect cannot drift apart;
// systems/hero-effects.ts applies them. See docs/archive/ability-redesign-plan.md (3장).
// (2026-11: the entry skills — a timed effect when the second hero of the party entered — went with the party;
// 비천's 춤추는 칼날, 홍련's 홍련화, 묵영's 그림자 분신 and 목청완's 빛의 창 became 권능, data/skills.ts. The two support
// heroes' "party" traits now work for the hero alone. 2026-11-30: 필살기 by hero; 루미나 (then 풍운객) has no trait, 골디나's
// trait is 골드 ×2 instead of a magnet.)

/** what a trait does, so the rules ask by effect, not by hero (2026-12-04, docs/archive/refactor-audit.md 6단계):
 *  - health: start health 1 + value; startBombs: + value 필살기 at the start
 *  - grazeReach: 스침 범위 × value; hyperItem: 각성 item time × (1 + value); coinBonus: + value share of a coin a kill
 *  - comboSword: every value-th kill of a combo a flying sword; pierce: basic shots go through value enemies
 *  - factor: adds value to a root factor (systems/factors.ts) — `factor` names which
 *  - none: no effect now */
export type TraitEffect =
  'health' | 'startBombs' | 'grazeReach' | 'hyperItem' | 'coinBonus' | 'comboSword' | 'pierce' | 'factor' | 'none';
export interface HeroTrait {
  name: string;
  effect: TraitEffect;
  /** with effect 'factor': which */
  factor?: FactorId;
  desc: (L: number) => string;
  /** the trait's number at this level (radius, chance, multiplier, count), when it has one */
  value?: (L: number) => number;
  /** shown when the trait has no effect yet (it needs a later step of the redesign) */
  pending?: string;
}
export interface Hero {
  name: string;
  /** which body art the hero uses (running or flying frames); no longer a road affinity */
  terrain: 'ground' | 'sky';
  tint: string | null;
  color: string;
  art: HeroArt;
  /** what the hero's basic shots look like (all heroes shoot the same) */
  projectile: string;
  /** none for 루미나 (2026-11-30: her 필살기 is enough) and 로잘리아 (not yet) */
  trait?: HeroTrait;
  /** floats on a 4-frame hover loop (루미나's slime, the others' wings): the frames play on their own, it shoots 루미나's
   *  마력탄 (slime-battle/shot), no sword swing (render/actors.ts, entities/player.ts) */
  hover?: true;
  /** px (at the 114 px drawing) the body rises and sinks with the 4-frame hover loop, for a sheet painted with the
   *  body still (골디나, 2026-12-12 사용자: "몸 흔들림은 코드로 넣어줘"): highest on frame 0, lowest on frame 2.
   *  Drawing only (render/actors.ts heroLift); the hero's place and hits do not move. */
  bob?: number;
  /** the hero's 필살기 (data/blasts.ts); 멸절 when not given */
  blast?: BlastKind;
}

const star5 = (L: number) => L >= 4;
const pct = (n: number) => Math.round(n * 100) + '%';

export const HEROES: Record<HeroId, Hero> = {
  pungun: {
    hover: true,
    art: { frames: { sheet: 'slime-battle/hero-hover' }, portrait: { sheet: 'characters/pungun-portrait' } },
    // (2026-12-09 사용자: a new name for the slime witch; the id stays 'pungun' so saves keep her)
    name: '루미나',
    terrain: 'ground',
    tint: null,
    color: '#ff8f6e',
    projectile: '마력탄',
    blast: 'clear',
  },
  cheolhyeol: {
    art: { frames: { sheet: 'hero-run', row: 1 }, portrait: { sheet: 'portraits', col: 1, row: 0 }, swapPose: 1 },
    name: '철혈',
    terrain: 'ground',
    tint: 'rgba(150,28,18,.42)',
    color: '#ff6b57',
    projectile: '권기',
    trait: {
      name: '철혈',
      effect: 'health',
      value: L => (star5(L) ? 2 : 1),
      desc: L => `체력 +${star5(L) ? 2 : 1}`,
    },
  },
  mukyoung: {
    art: { frames: { sheet: 'hero-run', row: 2 }, portrait: { sheet: 'portraits', col: 2, row: 0 }, swapPose: 2 },
    name: '묵영',
    terrain: 'ground',
    tint: 'rgba(8,12,30,.55)',
    color: '#a7b3d6',
    projectile: '암기',
    trait: {
      name: '묵영보',
      effect: 'grazeReach',
      value: L => 1.4 + 0.05 * L,
      desc: L => `스침 범위 +${pct(0.4 + 0.05 * L)}`,
    },
  },
  bicheon: {
    art: { frames: { sheet: 'hero-fly', row: 0 }, portrait: { sheet: 'portraits', col: 0, row: 1 }, swapPose: 3 },
    name: '비천',
    terrain: 'sky',
    tint: 'rgba(30,190,180,.36)',
    color: '#7fe6cf',
    projectile: '어검',
    trait: {
      name: '비천',
      effect: 'comboSword',
      value: L => 10 - L,
      desc: L => `연속 처치 ${10 - L}마다 마검이 날아가 가까운 적을 벤다 (기본 공격 4발 위력)`,
    },
  },
  unhak: {
    art: { frames: { sheet: 'hero-fly', row: 1 }, portrait: { sheet: 'portraits', col: 1, row: 1 }, swapPose: 4 },
    name: '운학',
    terrain: 'sky',
    tint: 'rgba(245,238,214,.5)',
    color: '#ffd77a',
    projectile: '깃털',
    trait: {
      name: '운학',
      effect: 'startBombs',
      value: L => (star5(L) ? 2 : 1),
      desc: L => `판 시작 필살기 +${star5(L) ? 2 : 1}`,
    },
  },
  // 베나티아 (2026-12-12 사용자: Codex's 백공작 takes 벨라나's slot, "백공작은 베나티아"; 벨라나 was 'hongryeon', saves
  // carry over): the queen on the white peacock, a hover sheet that flaps its wings with the body still (`bob`, as
  // 골디나); the illustration is the concept sheet's main figure, cut out (portrait, and the cut-in and victory fall
  // back to it). 벨라나's 필살기 and 흑익 stay.
  venatia: {
    hover: true,
    bob: 2.5,
    art: {
      frames: { sheet: 'characters/venatia-hover' },
      portrait: { sheet: 'characters/venatia-portrait' },
      // 깃털 (Codex): as wide as 루미나's 마력탄 looks at half alpha (214 of 256 px both), so no scale
      shot: { sheet: 'characters/venatia-shot' },
      shotScale: 1,
    },
    name: '베나티아',
    terrain: 'sky',
    tint: null,
    color: '#a9c4ff',
    projectile: '깃털 마력탄',
    // (2026-12-09 사용자: 타임 스톱 → 유도 다발, its swords in her colour; 흑익's crits land on them)
    blast: 'volley',
    trait: {
      name: '흑익',
      effect: 'factor',
      factor: 'critChance',
      value: L => 0.15 + 0.025 * L,
      desc: L => `치명타 ${pct(0.15 + 0.025 * L)} (피해 2배)`,
    },
  },
  // 로잘리아 (2026-12-12 사용자: Codex's 장미와 나방 takes 모르나's slot, "장미는 로잘리아"; 모르나 was 'morna', saves carry
  // over): the rose lady with the moth spirit, a hover sheet with the body still (`bob`), the concept sheet's main
  // figure cut out as her illustration, a heart for her shot. 모르나's 필살기 (타임 스톱) stays; no trait yet.
  rosalia: {
    hover: true,
    bob: 2.5,
    art: {
      frames: { sheet: 'characters/rosalia-hover' },
      portrait: { sheet: 'characters/rosalia-portrait' },
      // 하트 (Codex): 197 of 256 px wide at half alpha, scaled to look as wide as 루미나's 마력탄 (214)
      shot: { sheet: 'characters/rosalia-shot' },
      shotScale: 1.09,
    },
    name: '로잘리아',
    terrain: 'sky',
    tint: null,
    color: '#ff6f9e',
    projectile: '하트 마력탄',
    blast: 'timestop',
  },
  // 골디나 (ID yeoncheong; 2026-12-12 사용자: "골디나로 하자"): the top-hat witch on the golden dragon, back to play. Her
  // back-view sheet flaps its wings with the body still, so the body rises and sinks in code (`bob`); the
  // illustration is the concept sheet's main figure (portrait, and the cut-in and victory fall back to it).
  yeoncheong: {
    hover: true,
    bob: 2.5,
    art: {
      frames: { sheet: 'characters/yeoncheong-hover' },
      portrait: { sheet: 'characters/yeoncheong-portrait' },
      // 동전 (2026-12-12 사용자: "3번째거를 골디나의 발사체로", "판정이 같아야해서"): as wide as 루미나's 마력탄 looks
      shot: { sheet: 'characters/yeoncheong-shot' },
      shotScale: 0.945,
    },
    name: '골디나',
    terrain: 'sky',
    tint: null,
    color: '#ffd36a',
    projectile: '마력탄',
    blast: 'gold',
    trait: {
      name: '복전',
      effect: 'coinBonus',
      // 골드 a kill drops, ×2 (2026-11-30: was a magnet; the 필살기 골드 비 and this combine)
      value: () => 1,
      desc: () => '처치 시 골드 2배',
    },
  },
  cheongwan: {
    art: heroineArt(1),
    name: '목청완',
    terrain: 'ground',
    tint: null,
    color: '#e8ae88',
    projectile: '창',
    trait: {
      name: '일점관통',
      effect: 'pierce',
      value: L => (star5(L) ? 2 : 1),
      desc: L => `기본 공격이 적 ${star5(L) ? 2 : 1}명 관통`,
    },
  },
  seolyeong: {
    art: heroineArt(2),
    name: '매설영',
    terrain: 'ground',
    tint: null,
    color: '#e889a0',
    projectile: '채찍',
    trait: {
      name: '음풍보',
      effect: 'coinBonus',
      value: L => 0.5 + 0.1 * L,
      desc: L => `처치 시 골드 +${pct(0.5 + 0.1 * L)}`,
    },
  },
  soun: {
    art: heroineArt(3),
    name: '한소운',
    terrain: 'ground',
    tint: null,
    color: '#91baff',
    projectile: '쾌검',
    trait: {
      name: '쾌검',
      effect: 'hyperItem',
      value: L => 0.5 + 0.1 * L,
      desc: L => `각성 시간 +${pct(0.5 + 0.1 * L)}`,
    },
  },
  yoran: {
    art: heroineArt(4),
    name: '정요란',
    terrain: 'ground',
    tint: null,
    color: '#eee5c7',
    projectile: '검기',
    trait: {
      name: '정심',
      effect: 'none',
      value: L => 0.15 + 0.03 * L,
      // (hidden; its 조짐 went with the 권능 결정체, 2026-11-30: no effect now)
      desc: L => `공명의 조짐 목표 −${pct(0.15 + 0.03 * L)}`,
    },
  },
  ayeong: {
    art: heroineArt(5),
    name: '아영',
    terrain: 'ground',
    tint: null,
    color: '#8ed6cc',
    projectile: '화살',
    blast: 'volley',
    trait: {
      name: '명궁',
      effect: 'factor',
      factor: 'attackPct',
      value: L => 0.2 + 0.05 * L,
      desc: L => `공격력 +${pct(0.2 + 0.05 * L)}`,
    },
  },
};

function heroineArt(index: number): HeroArt {
  const group = index < 3 ? 'a' : 'b';
  return {
    frames: { sheet: `heroines/run-${group}`, row: index % 3 },
    portrait: { sheet: 'heroines/portraits', col: index % 3, row: Math.floor(index / 3) },
    cast: { sheet: `heroines/cast-${group}`, row: index % 3 },
    castScale: 1,
  };
}
