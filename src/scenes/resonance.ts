// 권능 choice (2026-11, docs/resonance-plan.md): a 권능 결정체 taken opens it at the next safe step
// (systems/crystal.ts). Three 권능 (systems/resonance.ts rollChoices): a new one or the next level of one held. One tap
// picks it; the
// fight waits until then (no countdown: it is a decision).
import { run } from '../core/run';
import { G } from '../core/context';
import { skillImage } from '../core/assets';
import { BR } from '../data/branches';
import { SKILLS, SKILL_LEVEL_MAX, SKILL_SLOTS, skillEffect } from '../data/skills';
import { openChoice } from './choice';
import { region } from '../systems/stage-info';
import { learn } from '../systems/abilities';
import { offerStep, rollChoices } from '../systems/resonance';
import { done } from '../app/scene-flow';

export function openResonance() {
  const offers = rollChoices();
  if (!offers.length) return done('resonance');
  openChoice({
    resonance: true,
    eyebrow: `S${run().stage} ${region().name} · 권능 ${run().resonances + 1}`,
    title: '권능',
    sub: `${run().skills.length} / ${SKILL_SLOTS}`,
    cards: offers.map(id => {
      const d = SKILLS[id],
        step = offerStep(id);
      return {
        image: skillImage(id),
        artClass: 'skill-choice-art',
        color: BR[d.br].color,
        tag: step.from ? `Lv ${step.from} → ${step.to}${step.to >= SKILL_LEVEL_MAX ? ' (최고)' : ''}` : '새 권능',
        title: d.name,
        desc: `${skillEffect(id, step.to)}<br><small>${d.axis} 성장</small>`,
        onPick: () => {
          run().resonances++;
          learn(id);
          done('resonance');
        },
      };
    }),
  });
}
