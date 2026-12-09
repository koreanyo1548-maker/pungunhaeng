import { run } from '../core/run';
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
  const c = run().crystals;
  const sk =
    run()
      .skills.map(s => `<b style="color:${BR[SKILLS[s.id].br].color}">${SKILLS[s.id].name}</b> Lv ${s.level}`)
      .join(', ') || '없음';
  return `<div class="run-stats"><span>최고 <b>${fmt(run().mode === 'raid' ? profile.raidBest : profile.best)}</b></span><span>${fmt(run().distance)}m</span><span>권능 <b>${run().resonances}</b></span><span>보스까지 ${fmt(Math.max(0, region().distance - run().distance))}m</span></div><span class="h">${run().mode === 'raid' ? '요격전' : `S${run().stage} ${region().name}`} · 캐릭터</span>${HEROES[run().hero].name} · 재화 사용 ${run().spent || 0}<span class="h">권능 결정체</span>${c.got} / ${BASELINE.crystal.count} (나온 것 ${c.placed})<span class="h">권능</span>${sk}`;
}
