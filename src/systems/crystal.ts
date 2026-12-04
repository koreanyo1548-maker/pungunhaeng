// 권능 결정체 (2026-11-30, docs/resonance-plan.md 8장): replaced the 공명의 조짐. Six times a run, at even distances
// (the middle of each tier step, BASELINE.crystal), one enemy of the next row carries a crystal: a random slot, its
// tier, size, health and speed those of the slot (not a 보물상자 or a 바위). Killing it gives the crystal at once (also
// to 무아지경 and the 필살기); it flies to the hero (CRYSTAL_FLIGHT s, the fight goes on), then the fight stops and
// three 권능 are offered (scenes/resonance.ts).
// An enemy that gets away takes its crystal with it: that chance is lost. Every run has the same six chances.
// The world: the 권능 condensed in a 마물 is taken in by the protagonist, reshaped, and passed on to the daughter.
import { run } from '../core/run';
import { present } from '../core/presentation';
import { G } from '../core/context';
import { chime } from '../core/audio';
import { random } from '../core/rng';
import { BASELINE } from '../data/baseline';
import { sceneFlow } from '../core/scene-port';
import { stageDistance } from './stage-info';

export const CRYSTAL_COLOR = '#c9b6ff';
/** seconds the crystal flies to the hero (render/crystal-art.ts) before its 권능 choice opens (2026-11-30: the
 *  choice waits for the flight, and the fight goes on meanwhile) */
export const CRYSTAL_FLIGHT = 1; // (2026-11-30: 0.5 → 1 s, the user's call after playing)

/** the distance the k-th crystal (0-based) comes at: the middle of its tier step */
export const crystalAt = (k: number) => (stageDistance() * (k + 0.5)) / BASELINE.crystal.count;

/** In a row just spawned (`id`), give one enemy the crystal when the next one is due (gameplay random). */
export function placeCrystal(id: number) {
  const c = run().crystals;
  if (c.placed >= BASELINE.crystal.count || run().distance < crystalAt(c.placed)) return;
  const slots = G.enemies.filter(e => e.row === id && !e.dead && !e.chest && !e.rock && !e.elite);
  if (!slots.length) return;
  slots[Math.min(slots.length - 1, Math.floor(random() * slots.length))].crystal = true;
  c.placed++;
}

/** A crystal enemy was killed: the crystal is taken at once; its 권능 choice opens at the next safe step. */
export function gainCrystal(e: { x: number; y: number }) {
  const c = run().crystals;
  c.got++;
  c.pending++;
  c.wait = CRYSTAL_FLIGHT;
  present.label('권능 결정체', e.x, e.y - 30, CRYSTAL_COLOR, 18);
  // the crystal flies to the hero (display only; it is already taken)
  present.startCrystalFlight(e.x, e.y);
  chime();
  present.syncHUD();
}

/** how far the run is toward the next crystal, 0 to 1 (the HUD's bar); 1 once all are out */
export function crystalProgress() {
  const c = run().crystals;
  if (c.placed >= BASELINE.crystal.count) return 1;
  const from = c.placed ? crystalAt(c.placed - 1) : 0;
  return Math.max(0, Math.min(1, (run().distance - from) / (crystalAt(c.placed) - from)));
}
/** metres to the next crystal, or null once all are out */
export function crystalLeft(): number | null {
  const c = run().crystals;
  return c.placed >= BASELINE.crystal.count ? null : Math.max(0, crystalAt(c.placed) - run().distance);
}

/** Opens a waiting 권능 choice once its crystal has reached the hero (CRYSTAL_FLIGHT s of game time). Called at the
 *  end of a step; false when it opened (the step is over). */
export function updateEncounter(dt = 0): boolean {
  const c = run().crystals;
  if (G.mode !== 'play' || c.pending <= 0) return true;
  c.wait = Math.max(0, (c.wait ?? 0) - dt);
  if (c.wait > 0 || !['flight', 'boss'].includes(run().phase)) return true;
  c.pending--;
  sceneFlow.go('resonance');
  return false;
}
