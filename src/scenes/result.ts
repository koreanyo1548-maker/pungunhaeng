import { profile } from '../core/profile';
import { fmt } from '../core/math';
import { G } from '../core/context';
import { BR } from '../data/branches';
import { BASELINE } from '../data/baseline';
import { HEROES } from '../data/heroes';
import { SKILLS } from '../data/skills';
import { region } from '../systems/stage-info';

/** The road so far (pause and result screens): the hero, the 권능 결정체 taken, and the 권능 held. */
export function runSummary() {
  if (!G.state) return '';
  const c = G.state.crystals;
  const sk =
    G.state.skills
      .map(s => `<b style="color:${BR[SKILLS[s.id].br].color}">${SKILLS[s.id].name}</b> Lv ${s.level}`)
      .join(', ') || '없음';
  return `<div class="run-stats"><span>최고 <b>${fmt(profile.best)}</b></span><span>${fmt(G.state.distance)}m</span><span>권능 <b>${G.state.resonances}</b></span><span>보스까지 ${fmt(Math.max(0, region().distance - G.state.distance))}m</span></div><span class="h">S${G.state.stage} ${region().name} · 캐릭터</span>${HEROES[G.state.hero].name} · 재화 사용 ${G.state.spent || 0}<span class="h">권능 결정체</span>${c.got} / ${BASELINE.crystal.count} (나온 것 ${c.placed})<span class="h">권능</span>${sk}`;
}
