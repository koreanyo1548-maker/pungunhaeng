import { G } from '../core/context';
import { BR } from '../data/branches';
import { BASELINE } from '../data/baseline';
import { HEROES } from '../data/heroes';
import { SKILLS } from '../data/skills';
import { region } from '../systems/flow';

/** The road so far (pause and result screens): the hero, the 권능 결정체 taken, and the 권능 held. */
export function runSummary() {
  if (!G.state) return '';
  const c = G.state.crystals;
  const sk =
    G.state.skills
      .map(s => `<b style="color:${BR[SKILLS[s.id].br].color}">${SKILLS[s.id].name}</b> Lv ${s.level}`)
      .join(', ') || '없음';
  return `<span class="h">S${G.state.stage} ${region().name} · 영웅</span>${HEROES[G.state.hero].name} · 엽전 사용 ${G.state.spent || 0}냥<span class="h">권능 결정체</span>${c.got} / ${BASELINE.crystal.count} (나온 것 ${c.placed})<span class="h">권능</span>${sk}`;
}
