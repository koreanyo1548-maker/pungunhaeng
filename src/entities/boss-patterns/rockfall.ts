import type { Boss } from '../../core/state-types';
import { G } from '../../core/context';
import { W } from '../../core/dom';
import { tone } from '../../core/audio';
import { present } from '../../core/presentation';
import { runHero } from '../../core/run';
import { region } from '../../systems/stage-info';
import type { BossPatternDef } from './types';

// 낙석 (안식의 모르나's own attack, 2026-12-08, docs/boss-signatures.md): the boss calls stones down one after another
// in a line across the whole field, from the side away from the hero toward it and past it. Every place on the hero's
// line is hit once, so standing still is no answer, nor is running to an edge: the hero steps back into a place a
// stone has just hit, before the next one lands beside it. Below 45% health a second line sweeps back the other way
// as soon as the first is done. Each landing place shows a red road from the start (the 운석's warning), and the
// stones fall one by one in that order, so the line can be read before it comes.

/** stones in a line, how far apart they land (px across), and seconds between two landings */
export const ROCKFALL = { stones: 6, step: 80, every: 0.32, warn: 0.8, fall: 620, r: 23 } as const;
/** seconds a stone takes from where it waits (y −70) to the hero's line */
const fallTime = () => (runHero().y + 70) / ROCKFALL.fall;

/** where a line's stones land, in order: across the field from one side (its edges 40 px in) */
export function rockfallLine(fromLeft: boolean) {
  const xs: number[] = [];
  for (let i = 0; i < ROCKFALL.stones; i++) xs.push(fromLeft ? 40 + i * ROCKFALL.step : W - 40 - i * ROCKFALL.step);
  return xs;
}
/** a line of stones, the first landing `delay` + warn s from now */
function line(fromLeft: boolean, delay: number) {
  rockfallLine(fromLeft).forEach((x, i) =>
    G.hazards.push({
      kind: 'boulder',
      x,
      y: -70,
      vy: ROCKFALL.fall,
      r: ROCKFALL.r,
      warn: delay + ROCKFALL.warn + i * ROCKFALL.every,
    }),
  );
}
/** seconds one line takes from its first warning to its last stone passing the hero */
const lineTime = () => ROCKFALL.warn + (ROCKFALL.stones - 1) * ROCKFALL.every + fallTime() + 0.2;

export const ROCKFALL_PATTERN: BossPatternDef = {
  warn: 0.9,
  // the first line starts on the side away from where the hero is when the warning starts
  lock: e => {
    e.rockfallFromLeft = e.targetX! >= W / 2;
  },
  attackTime: e => lineTime() + (e.hp < e.maxHp * 0.45 ? (ROCKFALL.stones - 1) * ROCKFALL.every + 0.4 : 0),
  start: e => {
    const fromLeft = !!e.rockfallFromLeft;
    line(fromLeft, 0);
    // below 45%: the second line starts at the far end as the first one's last stone lands, and comes back
    if (e.hp < e.maxHp * 0.45) line(!fromLeft, (ROCKFALL.stones - 1) * ROCKFALL.every + 0.4);
    e.cast = 0.6;
    present.ring(e.x, e.y + 40, region().color, 12, 120, 0.5);
    tone(150, 0.3, 'sawtooth', 0.1, 60);
  },
  // nothing more to do while the stones fall; the boss holds its pose
  attacking: e => {
    e.cast = Math.max(e.cast ?? 0, 0.1);
  },
};
