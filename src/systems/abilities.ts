import { run, runHero } from '../core/run';
import type { SkillDef } from '../data/skills';
import { present } from '../core/presentation';
import { withSkill } from '../core/skill-context';
import { on } from '../core/events';
import { G } from '../core/context';
import { SKILLS, SKILL_LEVEL_MAX, cooldown } from '../data/skills';
import type { SkillId } from '../data/skills';
import { targetable } from '../entities/enemies';
import type { SkillInstance } from '../core/state-types';

// 권능 at work (definitions in data/skills.ts). Event skills fire from combat events (a step, a 스침, a hit inside
// the 근접 ×3 line, every 10th kill of a 연속 처치), tick skills on their period while the stage fights, and aura
// skills (춤추는 칼날) every frame while it fights; 춤추는 칼날's clock (systems/skill-state.ts) runs only then.
export { hasSkill } from './skill-state';
const fighting = () => ['flight', 'boss'].includes(run().phase);

export function trig(type: SkillDef['trig'], data = {}) {
  if (!G.state) return;
  for (const s of [...run().skills]) {
    const d = SKILLS[s.id];
    if (d.trig !== type || G.time < (s.ready || 0)) continue;
    executeSkill(s, cooldown(d, s.level), () => d.fx?.(data, s.level, s));
  }
}
export function updateSkills(dt: number) {
  present.ageStrikes(dt);
  if (!fighting()) return;
  for (const s of [...run().skills]) {
    const d = SKILLS[s.id];
    if (d.trig === 'aura') {
      s.clock = (s.clock ?? 0) + dt;
      withSkill(s.id, () => d.fx(dt, s.level, s));
      continue;
    }
    if (d.trig !== 'tick' || G.time < (s.ready || 0)) continue;
    executeSkill(s, cooldown(d, s.level), () => d.fx(null, s.level, s));
  }
}
/** A 권능 chosen: a new one (level 1), or the next level of one held. It lasts for the run. */
export function learn(id: SkillId) {
  const held = run().skills.find(s => s.id === id);
  if (held) {
    held.level = Math.min(SKILL_LEVEL_MAX, held.level + 1);
    present.resetCallout(held);
  } else run().skills.push({ id, level: 1 });
  present.queueSkillLearn(id);
  present.syncHUD();
}

// Skills with an action trigger fire from combat events (tick skills run in updateSkills).
export function registerAbilityListeners() {
  on('graze', d => trig('graze', d));
  on('step', d => trig('step', d));
  on('nearHit', d => trig('nearHit', d));
  on('combo', d => trig('combo', d));
}

/** Visuals are emitted only for actual effects; the gameplay callback still always runs. False when it did nothing. */
function performSkill(s: SkillInstance, fn: () => void): boolean {
  const id = s.id,
    d = SKILLS[id],
    hasTarget = G.enemies.some(targetable);
  withSkill(id, fn);
  if (d.needsTarget && !hasTarget) return false;
  present.skillCallout(s);
  if (!d.ownCue) present.skillCue(id, runHero().x, runHero().y - 45, 115);
  return true;
}

/** Called only after each trigger's own eligibility checks; keep execution order identical. */
function executeSkill(s: SkillInstance, cooldown: number, effect: () => void) {
  s.ready = G.time + cooldown;
  // the HUD chip lights only when the skill did something
  if (performSkill(s, effect)) s.flash = G.time;
}
