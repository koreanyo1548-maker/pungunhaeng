// Which view the run is drawn in, and the hit sizes that go with it (2026-12-02).
// The perspective view (render/perspective.ts) is the default; `#view=top` in the address shows the old top view.
//
// One camera (2026-12-02, the user: "원근 기준이 각 개체마다 다르다"). In the perspective view every length is one of
// two things, each with one scale at every depth:
//   - the size of a thing (an enemy, the boss, the hero, a shot, a 운석, a boss orb, 골드, and the effects on them):
//     WORLD times larger than its logical numbers, then shrunk with depth;
//   - a distance across the field (where things are, how far an area or a column reaches, lane lines): as it is
//     logically, shrunk with depth by the same factor.
// Hits follow what is drawn ("B"): a thing's hit size is WORLD times its logical numbers. The boss is a big thing:
// BOSS_LOOK times its own numbers on top (its own size, not another camera). In the top view every factor is 1, so its
// rules are exactly as they were. Positions, speeds, timings and the seeded randomness are the same in both views.
export const perspectiveView = !(typeof location !== 'undefined' && /[#&]view=top\b/.test(location.hash));

/** how much larger a thing is drawn and hit than its logical numbers in the perspective view (1 in the top view) */
export const WORLD = perspectiveView ? 1.45 : 1;
/** how much larger the boss is than its own numbers, on top of WORLD (drawn 1.68 × in all; 2026-12-03 사용자: 20%
 *  smaller, it was 2.1 ×) */
export const BOSS_LOOK = perspectiveView ? 1.68 / 1.45 : 1;
/** hit sizes in this view, as before (the boss's includes its BOSS_LOOK) */
export const HIT = { hero: WORLD, enemy: WORLD, boss: WORLD * BOSS_LOOK };

/** an enemy's hit radius as it is drawn (the boss with its own size) */
export const enemyR = (e: { r: number; boss?: boolean }) => e.r * (e.boss ? HIT.boss : HIT.enemy);
/** a fixed reach of the boss's body (it has its own numbers where an enemy uses `r`) */
export const bossR = (n: number) => n * HIT.boss;
/** the hero's side of a hit (its own radius, a shot's width, its pick-up reach): `n` px in the top view */
export const heroR = (n: number) => n * HIT.hero;
