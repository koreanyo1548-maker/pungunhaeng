/** the hero, the basic shots and the enemies are drawn this many times their old size, and the enemies and the
 *  shots hit as wide as they are drawn; the hero's own hurt radius is unchanged (2026-12-01: 15% larger, then 10%
 *  more: 1.15 × 1.1) */
const SIZE_SCALE = 1.15 * 1.1;

export const TUNE = {
  sizeScale: SIZE_SCALE,
  /** 근접 처치: a kill this close above the player (px). The same line gives the ×3 score (`근접 ×3`). */
  nearDy: 154,
  /** 운해 stages: free up-down flight. Off: every stage moves left-right only (kept for later). */
  freeFlight: false,
  skyMinY: 330,
  skyMaxY: 700,
  grazeRadius: 26,
  /** the basic attack: one basic shot hits for this much (whole number; hero levels will raise it) */
  attack: 10,
  /** heroes' basic shots: drawn `art` times their old size (40 px with a hero's own art, 36 px for the shared basic shot: about 65 px
   *  visible), and they hit within `reach` px to either side of their line, to match what is drawn */
  basicShot: { art: 3 * SIZE_SCALE, reach: 30 * SIZE_SCALE },
  /** a 필살기 hits the boss for this many basic attacks (everything else dies) */
  blastBoss: 21,
  rockChance: 0.3,
};
/** a hero's basic attack at a level (the level is the only thing a level raises) */
export const attackAt = (level: number) => TUNE.attack + level - 1;
