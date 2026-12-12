// The stage's numbers, as the rules ask them (2026-12-04, docs/archive/refactor-audit.md 5단계: split from app/flow.ts,
// which runs the run's lifecycle and calls the lobby, result and HUD; the rules ask these and no more).
import { run } from '../core/run';
import { G } from '../core/context';
import { clamp } from '../core/math';
import { BASELINE, tierHealth } from '../data/baseline';
import { STAGES, STAGE_COUNT } from '../data/stages';
import { TUNE } from '../data/tune';
import { riftBossHealth } from './rift';

export function movementTier() {
  return G.state && G.mode !== 'title' ? region().world : 0;
}
export function movementName() {
  return ['질주', '도약', '비행'][movementTier()];
}
/** the current stage's data (stage 1 before one is picked) */
export function region() {
  return STAGES[clamp(G.state?.stage ?? 1, 1, STAGE_COUNT) - 1];
}
/** a 운해 stage: ground heroes ride a sword, enemies fly (movement stays left-right, TUNE.freeFlight) */
export const skyStage = () => !!G.state && G.mode !== 'title' && region().world === 2;
/** stage number as difficulty: 0 on stage 1, about 1.8 on stage 6 */
export function difficulty() {
  return Math.log2(run().stage + 1) - 1;
}
/** metres to run before the boss */
export function stageDistance() {
  return region().distance;
}
/** health of an enemy tier (1 to 6): the shots of the reference growth (Lv1, no 권능) × its attack. No distance
 *  multiplier: health grows only with the tier ladder (systems/ladder.ts). */
/** a tier's health on this stage (the stage's `health` factor, data/stages.ts) */
export const enemyHealth = (tier: number) =>
  Math.max(1, Math.round(tierHealth(tier, TUNE.attack) * (region().health ?? 1)));
/** the boss's health: BASELINE.bossSeconds of the reference basic attack (one shot a volley); 균열's own */
export function bossHealth() {
  if (G.state?.mode === 'rift') return riftBossHealth();
  return Math.round((BASELINE.bossSeconds * TUNE.attack) / BASELINE.fireInterval);
}
