// 원근 세계 규칙 (docs/perspective-world.md, 2026-12-02): in the perspective view (the default) things are not judged
// as pictures overlapping on a flat screen but as faces. Whatever comes at the hero is a face that grows as it nears;
// it is judged in the moment it crosses the hero's face — a thin slab of depth (SLAB) around the hero's line — and
// only across: its body touching the hero's body hurts, its outline reaching the hero's picture is a 스침. Before and
// behind the slab nothing touches, however the pictures overlap. The hero's own shots meet an enemy at that enemy's
// depth in the same way (app/loop.ts). The top view (`#view=top`) keeps its old rules: `planeRules` is false.
import { runHero } from '../core/run';
import { G } from '../core/context';
import { PLAYER_Y } from '../core/dom';
import { BOSS_LOOK, HERO_LOOK, WORLD, perspectiveView } from '../core/view';
import { HAZARD_KINDS } from '../data/hazard-kinds';
import type { HazardKind } from '../core/state-types';

/** whether this view judges by faces (the perspective view) */
export const planeRules = perspectiveView;
/** half the depth of the hero's face slab (logical px): a thing is judged while it is this close to the hero's line */
export const SLAB = 16;
/** The hero has two widths at its depth (px), and every judgement uses one of them (2026-12-07, 사용자: "피격 31, 스침
 *  130으로 … 이걸로 적용해줘"; before, 골드 and items had their own reach, docs/perspective-world.md):
 *  - its body, 31 across: a thing's body touching it hurts. Smaller than the picture, as a bullet game's hit point;
 *  - its outline, 130 across, about its whole picture (the slime and rider fill 61% of the 114 × sizeScale frame,
 *    measured 2026-12-02: 127): a thing's outline reaching it is a 스침, and a 골드 or item whose centre comes inside
 *    it is taken. A gap left for the hero is at least this wide on each side (entities/boss-patterns/shared.ts). */
// (both times HERO_LOOK since 2026-12-11: the hero is drawn 10% smaller, and judged so)
export const HERO_BODY = (31 / 2) * HERO_LOOK;
export const HERO_OUTLINE = (130 / 2) * HERO_LOOK;
/** half the depth within which a shot meets an enemy at its depth */
export const SHOT_SLAB = 24;

/** it was in the hero's face slab during this step (from `prevY` to `y`), so a fast one cannot skip it */
export const atPlane = (prevY: number, y: number) =>
  Math.max(prevY, y) >= PLAYER_Y - SLAB && Math.min(prevY, y) <= PLAYER_Y + SLAB;

/** half widths of a face at the hero's depth: `body` hurts, `edge` (its outline) reaching the hero's picture is a 스침 */
export type Face = { body: number; edge: number };

/** One rule for every face (2026-12-02, one camera, core/view.ts): its drawn width at the hero's depth (its logical
 *  width × WORLD, the boss × BOSS_LOOK too), and from its picture the half width of its body (touch) and of its whole
 *  outline (스침), as parts of that width. Measured from the art's opaque pixels (2026-12-02):
 *  - bat (every bat rank, the 정예 적): body 40% of the frame, wings 82%;
 *  - rock: body about 68%, outline about 84% (the 보물상자 as a rock);
 *  - 운석: the burning rock about 53% of its square, flame and glow 67%;
 *  - boss orb (drawn by code, render/projectiles.ts): the sphere is r, its glow reaches 1.375 r;
 *  - boss: body 40%, outline 84% (as before; its art is a pose sheet, not measured);
 *  - 죽창: as before (it is to be removed). */
const FACE = {
  bat: [0.2, 0.41],
  rock: [0.34, 0.42],
  meteor: [0.27, 0.34],
  orb: [1 / 2.75, 0.5],
  boss: [0.2, 0.42],
  spear: [0.3, 0.5],
} as const;
const face = (width: number, kind: keyof typeof FACE): Face => ({
  body: width * WORLD * FACE[kind][0],
  edge: width * WORLD * FACE[kind][1],
});

/** An enemy's face: bats as drawn (`face`, one size for every rank), a rock as its stone, the boss by its size. */
export function enemyFace(e: {
  size: number;
  r: number;
  face?: number;
  rock?: boolean;
  chest?: boolean;
  boss?: boolean;
}): Face {
  if (e.boss) return face(e.size * BOSS_LOOK, 'boss');
  if (e.rock) return face((e.r + 6) * 2, 'rock');
  if (e.chest) return face(e.size, 'rock');
  return face(e.face ?? e.size, 'bat');
}
/** A hazard's face, from its kind's width and ratios (data/hazard-kinds.ts): a 운석 as drawn, a boss orb with its
 *  glow, a 죽창 and a bullet as before. */
export function hazardFace(h: { kind: HazardKind; r: number }): Face {
  const k = HAZARD_KINDS[h.kind];
  return face(k.width(h.r), k.face);
}

/** its body meets the hero's body across */
export const touches = (x: number, f: Face) => Math.abs(x - runHero().x) < f.body + HERO_BODY;
/** its outline reaches the hero's picture (a 스침, when the bodies do not touch). 2026-12-03 (사용자): before, its
 *  outline had to reach the hero's small body, so a 운석 or a boss orb was a 스침 only within an 8-11 px band and
 *  slipping between two bats of a row was none. */
/** `reach`: the 스침 범위 multiplier (systems/hero-effects.ts grazeReach: 묵영's trait, 안개장막 로브 gear) widens the hero's
 *  outline for 스침 (2026-12-03 사용자: before, it did nothing in this view) */
export const brushes = (x: number, f: Face, reach = 1) => Math.abs(x - runHero().x) < f.edge + HERO_OUTLINE * reach;
/** how far the hero's picture reaches along the field from its line (logical px; 2026-12-09, 사용자: "골드, 아이템 획득
 *  범위를 그냥 캐릭터 전체 윤곽에 맞는 범위로 확대해줘"). The picture is about 190 px tall on screen (the heroes fill
 *  89-100% of their frame's height, 114 × sizeScale × WORLD, measured 2026-12-09); above the hero's line the field is
 *  drawn a little longer than it is (render/perspective.ts), so its top is 86 logical px up and its bottom 94 down. */
export const HERO_PICTURE = { up: 86 * HERO_LOOK, down: 94 * HERO_LOOK };
/** A 골드 or item whose centre comes inside the hero's whole picture: across its outline (130), along the field its
 *  height (HERO_PICTURE), during this step (from `prevY` to `y`). The 스침 범위 multipliers do not widen it. Before
 *  (2026-12-07 to 12-08) it had to cross the hero's thin face slab (±SLAB), so one that touched the picture's top or
 *  bottom was missed. */
export const takes = (x: number, prevY = PLAYER_Y, y = PLAYER_Y) =>
  Math.abs(x - runHero().x) < HERO_OUTLINE &&
  Math.max(prevY, y) >= PLAYER_Y - HERO_PICTURE.up &&
  Math.min(prevY, y) <= PLAYER_Y + HERO_PICTURE.down;
