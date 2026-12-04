import { runHero } from '../../core/run';
import type { Boss } from '../../core/state-types';
import { G } from '../../core/context';
import { W } from '../../core/dom';
import { clamp } from '../../core/math';
import { HERO_OUTLINE, hazardFace } from '../../systems/plane';
import { viewRules } from '../../systems/view-rules';
import { difficulty, region } from '../../systems/stage-info';

/** where the boss stands, and where it comes in and back from (each view's: systems/view-rules.ts) */
export const REST_Y = viewRules.bossRestY,
  FAR_Y = viewRules.bossFarY;
/** it throws orbs judged at the hero's face (원근) rather than the top view's bullets */
export const throwsOrbs = viewRules.bossThrows === 'orbs';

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
export const flightTime = (e: Boss, speed: number) => (runHero().y - throwY(e)) / speed;
/** 탑뷰: how fast the boss's bullets go, and where they start */
export const bulletSpeed = () => 200 + Math.min(80, difficulty() * 16);
export const bulletY = (e: Boss) => e.y + 60;
/** 탑뷰 and the first wall's gap: the lane beside the hero's when the warning starts */
export const lockSafeLane = (e: Boss) => clamp(Math.round((runHero().x - 48) / 96) + (e.cycle % 2 ? 1 : -1), 0, 4);
