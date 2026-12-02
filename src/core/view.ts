// Which view the run is drawn in, and the hit sizes that go with it (2026-12-02).
// The perspective view (render/perspective.ts) is the default; `#view=top` in the address shows the old top view.
// In the perspective view the hero (and its shots), the enemies and the boss are drawn larger than before
// (DRAW_SCALE), and — the user's call ("B": the hits follow what is drawn) — their hit sizes grow with them: touching,
// 스침, a shot or 권능 reaching an enemy, and picking up 엽전 and items. In the top view every factor is 1, so its
// rules are exactly as they were. Positions, speeds, timings and the seeded randomness are the same in both views.
export const perspectiveView = !(typeof location !== 'undefined' && /[#&]view=top\b/.test(location.hash));

/** how much larger things are drawn in the perspective view (render only) */
export const DRAW_SCALE = { hero: 1.45, enemy: 1.45, boss: 2.1 };
/** how much larger hits are in this view (all 1 in the top view) */
export const HIT = perspectiveView ? DRAW_SCALE : { hero: 1, enemy: 1, boss: 1 };

/** an enemy's hit radius as it is drawn (the boss by its own scale) */
export const enemyR = (e: { r: number; boss?: boolean }) => e.r * (e.boss ? HIT.boss : HIT.enemy);
/** a fixed reach of the boss's body (it has its own numbers where an enemy uses `r`) */
export const bossR = (n: number) => n * HIT.boss;
/** the hero's side of a hit (its own radius, a shot's width, its pick-up reach): `n` px in the top view */
export const heroR = (n: number) => n * HIT.hero;
