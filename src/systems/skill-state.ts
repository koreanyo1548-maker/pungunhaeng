import { G } from '../core/context';
// Read-only 권능 ownership, independent of execution and rendering (data/skills.ts, systems/abilities.ts).

/** 권능 that stay on for a while (2026-12-01, provisional):
 *  - 어검진: its swords circle for `on` seconds of every `every`, from the moment it is learned (fighting time)
 *  - 그림자 분신: a 스침 calls the clones for `on` seconds (by level); it can be called again `cd` seconds after
 *    it was called (a 스침 while it is on or cooling down changes nothing) */
export const EOGEOM_CYCLE = { every: 4, on: 2 };
export const GRIMJA = { cd: 8, on: [3, 4, 5] };

export function hasSkill(id: string): boolean {
  return !!G.state?.skills?.some(s => s.id === id);
}
/** the level of a held skill, 0 when not held */
export function skillLevel(id: string): number {
  return G.state?.skills?.find(s => s.id === id)?.level ?? 0;
}
/** 어검진's swords are out now (its clock runs only while the stage fights, systems/abilities.ts) */
export function eogeomOn(): boolean {
  const s = G.state?.skills?.find(x => x.id === 'eogeom');
  return !!s && (s.clock ?? 0) % EOGEOM_CYCLE.every < EOGEOM_CYCLE.on;
}
/** 그림자 분신's clones are out now */
export function grimjaOn(): boolean {
  const s = G.state?.skills?.find(x => x.id === 'grimja');
  return !!s && (s.until ?? -1) > G.time;
}
