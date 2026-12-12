// 루트 팩터 (docs/equipment-plan.md, 4장): every source of meta growth gives factors, and they are added up here.
// The game rules read only `factor(id)`. Sources:
//   - 장비: the fighting hero's gear, copied into the run's snapshot when it starts (core/profile.ts metaSnapshot)
//   - 영웅 특성: the traits that are factors (베나티아 흑익 치명타, 숨긴 아영 공격력), while they are on (systems/hero-effects.ts)
// A hero's level gives the attack itself (hero-effects heroAttack). 권능 learned in a run are not factors.
import { run } from '../core/run';
import type { HeroId } from '../data/roster';
import { G } from '../core/context';
import { addFactors } from '../data/factors';
import type { FactorId, Factors } from '../data/factors';
import { activeHeroId } from './formation';
import { traitEffect } from './hero-effects';
import { HEROES } from '../data/heroes';

/** Everything the fighting hero gets now, added up. */
export function rootFactors(): Factors {
  const sum: Factors = {};
  if (!G.state?.meta) return sum;
  addFactors(sum, run().meta.gear?.[activeHeroId()] ?? []);
  // a trait that gives a factor (data/heroes.ts effect 'factor': 베나티아 흑익 치명타, 숨긴 아영 공격력), while it is on
  const trait = HEROES[activeHeroId()].trait,
    v = trait?.effect === 'factor' ? traitEffect('factor') : undefined;
  if (v) sum[trait!.factor!] = (sum[trait!.factor!] ?? 0) + v;
  return sum;
}
/** One factor of the fighting hero now (0 when nothing gives it). */
export const factor = (id: FactorId): number => rootFactors()[id] ?? 0;
/** A factor from one hero's own gear (for what is set once per hero when the run starts, like health). */
export const heroGearFactor = (hero: string, id: FactorId): number =>
  (G.state?.meta?.gear?.[hero as HeroId] ?? []).reduce((n: number, e) => n + (e.factor === id ? e.value : 0), 0);
