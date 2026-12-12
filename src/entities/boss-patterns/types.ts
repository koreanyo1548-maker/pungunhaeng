import type { Boss } from '../../core/state-types';

/** One boss attack (2026-12-04, docs/archive/refactor-audit.md 3단계). The boss's cycle (entities/boss.ts) is the same for
 *  every pattern — enter, warning, attack, 빈틈 (recover) — and asks the pattern what to do at each step. A new
 *  pattern is one file here, registered in index.ts, with its warning picture in render/boss-ui.ts. */
export interface BossPatternDef {
  /** seconds of warning */
  warn: number;
  /** when its warning starts (after the boss has locked where the hero is: targetX, targetY) */
  lock?(e: Boss): void;
  /** each step of its warning */
  aiming?(e: Boss, dt: number): void;
  /** seconds its attack lasts, from when it starts */
  attackTime(e: Boss): number;
  /** when its attack starts */
  start?(e: Boss): void;
  /** each step of its attack, when it is not a run of volleys (the charge) */
  attacking?(e: Boss, dt: number): void;
  /** one volley (entities/boss.ts bossAttack adds the boss's cast, sound and ring) */
  volley?(e: Boss): void;
  /** seconds to the next volley, after one */
  cadence?(e: Boss): number;
  /** when its attack ends; without it the boss shows a 빈틈 (recover) */
  end?(e: Boss): void;
  /** every step, whatever the boss is doing (a throw still waiting) */
  everyStep?(e: Boss, dt: number): void;
}
