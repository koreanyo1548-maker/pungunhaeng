import type { Boss } from '../../core/state-types';
import { G } from '../../core/context';
import { BOSS_Y, W } from '../../core/dom';
import { clamp } from '../../core/math';
import { HERO_OUTLINE, hazardFace, planeRules } from '../../systems/plane';
import { difficulty, region } from '../../systems/flow';

/** where the boss stands, and where it comes in and back from: in the perspective view far away, its head just below
 *  the boss bar (centre at about 29% of the screen; the user, 2026-12-03: further back than 180, so its fan has room
 *  to spread); in the top view as before */
export const REST_Y = planeRules ? 120 : BOSS_Y,
  FAR_Y = planeRules ? -260 : -140;

// 원근 (docs/perspective-world.md): the boss stays where it is and throws orbs — faces that grow as they come and are
// judged at the hero's face (systems/plane.ts), to be dodged only. Every volley leaves a gap the hero's whole picture
// fits through (GAP from its middle to the nearest orb: the orb's glow plus the hero's outline, and 4 px), and a gap
// that moves never moves further than the hero can go in time (tests/e2e/boss-orbs.mjs checks both).

/** a boss orb's radius (2026-12-03 사용자: 20% smaller, it was 20) */
export const ORB_R = 16;
export const GAP = () => hazardFace({ kind: 'orb', r: ORB_R }).edge + HERO_OUTLINE + 4;
export function orb(x: number, y: number, vx: number, vy: number) {
  G.hazards.push({ kind: 'orb', x, y, vx, vy, r: ORB_R, warn: 0, color: region().color });
}
/** where a row's orbs arrive across the field: every `step` px outward from a gap at `gap`, inside the field */
export function rowAround(gap: number, step: number) {
  const xs: number[] = [];
  for (let x = gap - GAP(); x >= 8; x -= step) xs.push(x);
  for (let x = gap + GAP(); x <= W - 8; x += step) xs.push(x);
  return xs;
}
export const orbSpeed = () => 210 + Math.min(70, difficulty() * 14);
/** where the boss's throws start */
export const throwY = (e: Boss) => e.y + 40;
/** seconds an orb takes from the boss to the hero's line: sideways speeds are set so it arrives where meant */
export const flightTime = (e: Boss, speed: number) => (G.player.y - throwY(e)) / speed;
/** 탑뷰: how fast the boss's bullets go, and where they start */
export const bulletSpeed = () => 200 + Math.min(80, difficulty() * 16);
export const bulletY = (e: Boss) => e.y + 60;
/** 탑뷰 and the first wall's gap: the lane beside the hero's when the warning starts */
export const lockSafeLane = (e: Boss) => clamp(Math.round((G.player.x - 48) / 96) + (e.cycle % 2 ? 1 : -1), 0, 4);
