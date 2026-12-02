// 원근 세계 규칙 (docs/perspective-world.md, 2026-12-02): in the perspective view (the default) things are not judged
// as pictures overlapping on a flat screen but as faces. Whatever comes at the hero is a face that grows as it nears;
// it is judged in the moment it crosses the hero's face — a thin slab of depth (SLAB) around the hero's line — and
// only across: its body touching the hero's body hurts, its edge passing beside the hero's body is a 스침. Before and
// behind the slab nothing touches, however the pictures overlap. The hero's own shots meet an enemy at that enemy's
// depth in the same way (systems/loop.ts). The top view (`#view=top`) keeps its old rules: `planeRules` is false.
import { G } from '../core/context';
import { PLAYER_Y } from '../core/dom';
import { HIT, perspectiveView } from '../core/view';

/** whether this view judges by faces (the perspective view) */
export const planeRules = perspectiveView;
/** half the depth of the hero's face slab (logical px): a thing is judged while it is this close to the hero's line */
export const SLAB = 16;
/** half the width of the hero's body (logical px at the hero's depth): small, as a bullet game's hit point */
export const HERO_BODY = 14;
/** half the depth within which a shot meets an enemy at its depth */
export const SHOT_SLAB = 24;

/** it was in the hero's face slab during this step (from `prevY` to `y`), so a fast one cannot skip it */
export const atPlane = (prevY: number, y: number) =>
  Math.max(prevY, y) >= PLAYER_Y - SLAB && Math.min(prevY, y) <= PLAYER_Y + SLAB;

/** half widths of a face at the hero's depth: `body` hurts, `edge` (outside the body) is a 스침 */
export type Face = { body: number; edge: number };

/** An enemy's face: its drawn width (bats are drawn at one size, `face`; a rock as its stone) at the view's scale;
 *  the body is the middle of it (a bat's body, not its wings), the edge reaches the wing tips. */
export function enemyFace(e: {
  size: number;
  r: number;
  face?: number;
  rock?: boolean;
  chest?: boolean;
  boss?: boolean;
}): Face {
  const w = (e.face ?? (e.rock ? (e.r + 6) * 2 : e.size)) * (e.boss ? HIT.boss : HIT.enemy),
    [body, edge] = e.boss ? [0.2, 0.42] : e.rock || e.chest ? [0.34, 0.46] : [0.18, 0.46];
  return { body: w * body, edge: w * edge };
}
/** A hazard's face: a 운석 as its rock (drawn 1.69 × r across), a boss orb as its sphere (r), others (죽창) by r. */
export function hazardFace(h: { kind: string; r: number }): Face {
  const radius = (h.kind === 'meteor' ? h.r * 1.69 : h.kind === 'orb' ? h.r : h.r * 2) * HIT.enemy,
    [body, edge] = h.kind === 'orb' ? [0.85, 1.5] : [0.6, 1];
  return { body: radius * body, edge: radius * edge };
}

/** its body meets the hero's body across */
export const touches = (x: number, f: Face) => Math.abs(x - G.player.x) < f.body + HERO_BODY;
/** its edge passes beside the hero's body (a 스침, when it does not touch) */
export const brushes = (x: number, f: Face) => Math.abs(x - G.player.x) < f.edge + HERO_BODY;
