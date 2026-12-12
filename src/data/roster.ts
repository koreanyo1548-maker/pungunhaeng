// The one list of characters, in display order. Adding a hero or an 인연 starts here: add the id, then the type
// checker asks for everything else the character needs (its entry in data/heroes.ts or data/npcs.ts). New
// characters join the 상점's hero offers on their own. See docs/adding-characters.md.
// This file imports nothing, so any module can read the lists without import-order concerns.

export const HERO_IDS = [
  'pungun',
  'cheolhyeol',
  'mukyoung',
  'bicheon',
  'unhak',
  'venatia',
  'rosalia',
  'yeoncheong',
  'cheongwan',
  'seolyeong',
  'soun',
  'yoran',
  'ayeong',
] as const;
export type HeroId = (typeof HERO_IDS)[number];
/** the heroes in play (docs/equipment-plan.md, 5장): the others keep their data and art but are hidden from the
 *  영웅 list, the 상점 and the hero screen (2026-11-30: 비천 was taken out; each of the four has their own 필살기;
 *  2026-12-09 사용자: only 루미나 (pungun) and 벨라나 (hongryeon) are left, 골디나 and 아영 are hidden too) */
// (2026-12-11 사용자: 모르나 joins as the third, Codex's art; 2026-12-12: 골디나 (yeoncheong) back as the fourth, new art;
// 2026-12-12 사용자: Codex's 베나티아 and 로잘리아 take 벨라나's and 모르나's slots, with new ids — "변수명도 바꿔줘";
// saves carry the old ids' progress over, core/profile.ts RENAMED_HEROES)
export const PLAYABLE_HEROES = ['pungun', 'venatia', 'rosalia', 'yeoncheong'] as const satisfies readonly HeroId[];
export const playable = (id: string): id is HeroId => (PLAYABLE_HEROES as readonly string[]).includes(id);

export const NPC_IDS = ['dosa', 'milsa', 'monk', 'yeonhyeop', 'yakseon', 'uijeok'] as const;
export type NpcId = (typeof NPC_IDS)[number];

/**
 * Where a picture is: a sheet (an image registered in assets/manifest.ts) and a cell of its grid (0-based).
 * Shared sheets have their grid listed in core/assets.ts (SHEET_GRIDS). A sheet that is not listed holds one
 * character: a single picture, or one row of four frames.
 */
export type Cell = { sheet: string; col?: number; row?: number };
export type HeroArt = {
  /** four running (땅) or flying (하늘) frames: one row of a four-column sheet */
  frames: Cell;
  /** Visual scale for the flight or running sprite, relative to the default hero. */
  frameScale?: number;
  /** the face shown on cards, the HUD and menus */
  portrait: Cell;
  /** the picture of the 필살기 cut-in (render/spectacle.ts); the portrait when not given */
  cutin?: Cell;
  /** the picture on the result screen after a win (app/flow.ts); the portrait when not given */
  victory?: Cell;
  /** row of skills/swap-poses.webp drawn when the hero swaps in; none: no swap pose */
  swapPose?: number;
  /** Optional dedicated four-frame cast atlas. */
  cast?: Cell;
  castScale?: number;
  /** a hover hero's own basic shot, pointing up with its head at the picture's middle (render/projectiles.ts
   *  heroShot); 루미나's 마력탄 when not given. Drawn only: every hero's shot hits the same (data/tune.ts basicShot). */
  shot?: Cell;
  /** the shot's drawn width relative to the 마력탄 (SLIME_SHOT_SIZE), so that it looks as wide as the 마력탄 */
  shotScale?: number;
};
