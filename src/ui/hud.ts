import { run, runHero } from '../core/run';
import { liveBoss } from '../core/state-types';
import { pickupPicture } from '../core/pickup-art';
import { G } from '../core/context';
import { profile } from '../core/profile';
import { artImage, skillImage } from '../core/assets';
import { $, H, W } from '../core/dom';
import { fmt } from '../core/math';
import { BR } from '../data/branches';
import { PLAYABLE_HEROES } from '../data/meta';
import { freeIn } from '../systems/shop';
import { SKILLS } from '../data/skills';
import { region, stageDistance } from '../systems/stage-info';
import { CRYSTAL_COLOR, crystalLeft, crystalProgress } from '../systems/crystal';
import { crystalIconUrl } from '../core/crystal-art';
import { BASELINE } from '../data/baseline';
import { AIM, RIFT } from '../data/modes';

export function notify(text: string, duration = 1.5, portrait?: string) {
  $('toast').textContent = text;
  $('toast').classList.toggle('portrait-toast', !!portrait);
  if (portrait) {
    const im = document.createElement('img');
    im.src = portrait;
    im.alt = '';
    im.draggable = false;
    $('toast').prepend(im);
  }
  $('toast').classList.add('show');
  G.toastTimer = duration;
}
/** 균열's best in words: the waves got through, or 균열 돌파 once its boss is beaten */
export const riftBestText = (n = profile.riftBest) => (n > RIFT.waves ? '균열 돌파' : `웨이브 ${n}`);
export function showBest() {
  // (요격전 keeps its own best, data/modes.ts; 균열's is how far it got)
  const inRun = G.mode !== 'title' ? G.state?.mode : undefined;
  const bestOf = (mode?: string) =>
    mode === 'raid' ? profile.raidBest : mode === 'aim' ? profile.aimBest : profile.best;
  $('best').textContent = inRun === 'rift' ? '최고 ' + riftBestText() : '최고 ' + fmt(bestOf(inRun));
  $('introBest').textContent = '최고 기록 ' + (profile.mode === 'rift' ? riftBestText() : fmt(bestOf(profile.mode)));
}
/** The bank of 골드 on the title screen. */
export function showBank() {
  $('bankCoins').textContent = fmt(profile.coins);
  // the ways in on the title: how far each one has come, and a mark on 상점 when its free 새로고침 is back
  // (2026-11: the 인연 tile is hidden while 인연 are not used; index.html, scenes/cards.ts)
  const heroes = PLAYABLE_HEROES.filter(id => profile.heroes[id] > 0).length,
    wait = freeIn(),
    free = !wait;
  $('hubHeroes').textContent = `${heroes} / ${PLAYABLE_HEROES.length}`;
  $('hubShop').textContent = free ? '무료 새로고침' : `${Math.ceil(wait / 60000)}분 뒤 무료`;
  $('hubBadge').classList.toggle('hidden', !free);
  $('openShop').classList.toggle('ready', free);
}
export function announce(top: string, title: string, sub: string, color = '#ffe0a0', duration = 2) {
  G.banner = { top, title, sub, color, life: duration, total: duration };
}
/** restart a CSS animation class on an element (the HUD's first-frame pops, styles/spectacle.css) */
function replay(el: HTMLElement, cls: string) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
let shownScore = 0,
  shownHp = -1;
export function syncHUD() {
  // (a new run: its transient state starts with heartCache -1, core/run-state.ts)
  if (G.heartCache === -1) {
    shownHp = -1;
    shownScore = run().score;
  }
  // a big jump of the score (the boss, a 필살기's kills) pops the number (2026-12-09 연출 점검)
  if (run().score - shownScore >= 1000) replay($('score'), 'surge');
  shownScore = run().score;
  $('score').textContent = fmt(run().score);
  $('runCoins').textContent = fmt(run().coins);
  syncItemTimers();
  $('distance').textContent = fmt(run().distance) + ' m';
  if (G.heartCache !== runHero().hp * 10 + runHero().maxHp) {
    G.heartCache = runHero().hp * 10 + runHero().maxHp;
    // a heart just lost breaks (bursts large and red on its first frame, then greys), and the row shakes
    const hp = runHero().hp,
      broke = shownHp > hp && G.mode === 'play';
    $('hearts').innerHTML = Array.from(
      { length: runHero().maxHp },
      (_, i) => `<span class="${i < hp ? '' : broke && i < shownHp ? 'lost break' : 'lost'}">♥</span>`,
    ).join('');
    if (broke) replay($('hearts'), 'hit');
    shownHp = hp;
    $('hearts').setAttribute('aria-label', `남은 체력 ${runHero().hp}`);
  }
  // the stage box: the stage, the way to the next 권능 결정체 (the bar), and the distance left to the boss
  const left = Math.max(0, stageDistance() - run().distance),
    gauge = crystalProgress(),
    next = crystalLeft();
  const rift = run().mode === 'rift' ? run().rift : undefined,
    aim = run().mode === 'aim' ? run().aim : undefined;
  // 조준전 (systems/aim.ts): its health gauge is on the field, over the hero; the box says the wave and what is left
  $('hud').classList.toggle('aim-run', !!aim);
  $('aimAssist').classList.toggle('hidden', !aim);
  if (aim) syncAimAssist();
  // (균열: the wave and the time to its charge, systems/rift.ts)
  $('stage').textContent = rift
    ? `${RIFT.name} · 웨이브 ${Math.max(1, rift.wave)} / ${RIFT.waves}`
    : aim
      ? `${AIM.name} · 편대 ${Math.max(1, aim.wave)} / ${AIM.waves}`
      : `S${run().stage} ${region().name} · ${next === null ? '결정체 끝' : `결정체 ${fmt(next)}m`}`;
  syncQuestHUD();
  $('stageName').textContent = aim
    ? run().phase === 'flight'
      ? aim.foes.length
        ? `남은 적 ${aim.foes.length}`
        : '다음 편대'
      : `${region().boss} 출현`
    : rift
      ? rift.state === 'fight'
        ? `돌격까지 ${Math.ceil(rift.timer)}초`
        : rift.state === 'charge'
          ? '돌격!'
          : run().phase === 'flight'
            ? '다음 웨이브'
            : `${region().boss} 출현`
      : run().phase === 'flight'
        ? `권능 ${run().resonances}번 · 보스까지 ${fmt(left)}m`
        : `${region().boss} 출현`;
  $('stagefill').style.width =
    (aim
      ? run().phase === 'flight'
        ? (Math.max(0, aim.wave - (aim.foes.length ? 1 : 0)) / AIM.waves) * 100
        : 100
      : rift
        ? rift.state === 'fight'
          ? (rift.timer / RIFT.waveTime) * 100
          : 0
        : run().phase === 'flight'
          ? Math.min(100, gauge * 100)
          : 0) + '%';
  $('bombcount').textContent = run().bombs;
  $('blast').disabled = !run().bombs || G.mode !== 'play' || ['clear', 'warning'].includes(run().phase);
  // (조준전's boss is on its own list, systems/aim.ts)
  const boss = aim
    ? aim.boss && !aim.boss.dead
      ? { hp: aim.boss.hp, maxHp: aim.boss.maxHp, action: aim.boss.action === 'exposed' ? 'recover' : '' }
      : undefined
    : G.enemies.find(liveBoss);
  $('bossbar').classList.toggle('hidden', !boss);
  $('hud').classList.toggle('boss', !!boss);
  $('stageHud').classList.toggle('hidden', !!boss);
  if (boss) {
    $('bossname').textContent = 'S' + run().stage + ' · ' + region().boss;
    $('bossfill').style.width = (100 * Math.max(0, boss.hp)) / boss.maxHp + '%';
    $('bosspercent').textContent = Math.ceil((Math.max(0, boss.hp) / boss.maxHp) * 100) + '%';
    $('bossbar').classList.toggle('exposed', boss.action === 'recover');
    // only the opening is written (it is the player's chance); what the boss is about to do is shown on the field,
    // by its pose, its red glow and the roads (render/boss-ui.ts), not as words on the bar (2026-12-09 연출 점검)
    $('bossState').textContent = boss.action === 'recover' ? '빈틈 · 피해 ×1.6' : '';
  }
}
export function syncQuestHUD() {
  // the 권능 held, with their level; a chip lights when its skill goes off (or while a window skill is on)
  const key = run()
    .skills.map(s => s.id + s.level)
    .join();
  if (key !== G.skillsKey) {
    G.skillsKey = key;
    $('skills').innerHTML = run()
      .skills.map(s => {
        const d = SKILLS[s.id];
        return `<span class="chip" data-id="${s.id}" title="${d.name} Lv ${s.level}" style="--c:${BR[d.br].color}">${artImage(skillImage(s.id))}<i class="stars">${s.level}</i></span>`;
      })
      .join('');
  }
  for (const el of $('skills').children) {
    const id = (el as HTMLElement).dataset.id,
      sk = run().skills.find(x => x.id === id);
    el.classList.toggle(
      'lit',
      // (a 권능 that stays on, 춤추는 칼날 and 그림자 분신, stays lit while it is out: data/skills.ts isOn)
      !!sk && (G.time - (sk.flash ?? -9) < 0.3 || !!SKILLS[sk.id].isOn?.(sk)),
    );
  }
  {
    const cb = $('combo');
    cb.classList.toggle('off', run().combo < 5 || G.mode !== 'play');
    $('comboNum').textContent = run().combo;
    $('comboMult').textContent = '점수 ×' + Math.min(5, 1 + Math.floor(run().combo / 10));
  }
  syncSwapHUD();
  // the strip (where the 공명의 조짐 was) is hidden since 2026-11-30 (no 결정체 gauge in play; the pause and result
  // screens still say how many were taken). Its contents are kept up to date for when it comes back.
  const c = run().crystals,
    el = $('questHud'),
    all = BASELINE.crystal.count;
  el.classList.add('hidden');
  el.style.setProperty('--c', CRYSTAL_COLOR);
  $('questTitle').textContent = '결정체';
  el.classList.toggle(
    'hot',
    G.enemies.some(e => e.crystal && !e.dead),
  );
  const qp = crystalIconUrl;
  if ($('questImg').dataset.src !== qp) {
    $('questImg').dataset.src = qp;
    $('questImg').src = qp;
  }
  el.setAttribute('aria-label', `권능 결정체: ${c.got}/${all}`);
  $('questText').textContent = '권능 결정체';
  $('questCount').textContent = `${c.got}/${all}`;
  $('questFill').style.width = Math.min(100, (c.got / all) * 100) + '%';
}
/** The action button column: only 필살기 now. The old swap button keeps its place hidden, so 필살기 does not move.
 * There is no charge any more: the ring is full while a 필살기 is left, and the number says how many. */
export function syncSwapHUD() {
  const ub = $('blast');
  ub.style.setProperty('--c', '#ffd77a');
  ub.style.setProperty('--p', run().bombs > 0 ? '100' : '0');
  ub.classList.toggle('cool', !run().bombs);
  $('ultHint').textContent = '';
  // 오른쪽 줄의 적이 버튼 뒤를 지나가면 버튼을 흐리게 해서 적을 가리지 않는다.
  const veil = G.enemies.some(e => !e.dead && !e.boss && e.x > W - 120 && e.y > H * 0.42 && e.y < H * 0.7);
  ub.classList.toggle('veil', veil);
}

/** Timed item effects stay readable without repeated labels over the player. */
function syncItemTimers() {
  const effects = [
    ['magnet', '자석'],
    ['double', '점수 두 배'],
    ['dual', '듀얼샷'],
    ['hyper', '무적'],
  ] as const;
  const key = effects.map(([id]) => Math.ceil(run()[id])).join();
  const box = $('itemTimers');
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.innerHTML = effects
    .filter(([id]) => run()[id] > 0)
    .map(([id, name]) => {
      return `<span aria-label="${name} ${Math.ceil(run()[id])}초" title="${name}"><img src="${pickupPicture(id)}" alt="">${Math.ceil(run()[id])}s</span>`;
    })
    .join('');
}

/** 조준전's 조준 보조 button: on or off (profile.aimAssist) */
export function syncAimAssist() {
  const on = profile.aimAssist,
    button = $('aimAssist');
  button.classList.toggle('on', on);
  button.setAttribute('aria-pressed', String(on));
  $('aimAssistState').textContent = on ? 'ON' : 'OFF';
}
