// 권능 choice (2026-11, docs/resonance-plan.md): what a 권능 결정체 gives. Three 권능 are offered (CHOICES): a skill not
// held yet (while a slot is free, SKILL_SLOTS) or the next level of one held (up to SKILL_LEVEL_MAX). Which three
// is rolled from the gameplay stream, so a seed replays the same offers.
import { run } from '../core/run';
import { G } from '../core/context';
import { random } from '../core/rng';
import { SKILLS, SKILL_IDS, SKILL_LEVEL_MAX, SKILL_SLOTS } from '../data/skills';
import type { SkillId } from '../data/skills';

/** how many 권능 a choice offers */
export const CHOICES = 3;

/** Every 권능 a choice could give now: new ones while a slot is free, and the next level of those held. */
export function candidates(): SkillId[] {
  const held = run().skills,
    free = held.length < SKILL_SLOTS;
  return SKILL_IDS.filter(id => {
    const s = held.find(x => x.id === id);
    return s ? s.level < SKILL_LEVEL_MAX : free;
  });
}

/** The offers of this choice (gameplay random): up to CHOICES of the candidates, in roster order. */
export function rollChoices(): SkillId[] {
  const pool = candidates(),
    out: SkillId[] = [];
  while (out.length < CHOICES && pool.length) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return out.sort((a, b) => SKILL_IDS.indexOf(a) - SKILL_IDS.indexOf(b));
}

/** "새 권능" or "Lv 1 → 2" for an offer */
export function offerStep(id: SkillId) {
  const s = run().skills.find(x => x.id === id);
  return s ? { from: s.level, to: s.level + 1 } : { from: 0, to: 1 };
}
export const skillName = (id: SkillId) => SKILLS[id].name;
