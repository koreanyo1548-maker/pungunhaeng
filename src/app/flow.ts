import { clearEffects } from '../fx/runner';
import { run } from '../core/run';
import { resetFx } from '../render/fx-state';
import { lobbyStage, lobbyStageOpen, showLobby } from '../ui/lobby';
import { createRunState, createPlayer, createRunTransient } from '../core/run-state';
import { clearSkillAnimations } from '../render/skill-animation';
import { clearCallouts } from '../render/callout';
import { clearCrystalFlights } from '../render/crystal-art';
import { go } from './scene-flow';
import { seedRun } from '../core/rng';
import { G } from '../core/context';
import { metaSnapshot, openNextStage, profile, saveProfile } from '../core/profile';
import { chime, initAudio, tone } from '../core/audio';
import { $, PLAYER_Y, W } from '../core/dom';
import { clamp, fmt, josa } from '../core/math';
import { settle } from '../data/meta';
import { STAGES, STAGE_COUNT } from '../data/stages';
import { BASELINE, tierHealth } from '../data/baseline';
import { TUNE } from '../data/tune';
import { runSummary } from '../scenes/result';
import { VICTORY_SCORE, runBonus } from '../systems/score';
import { factor } from '../systems/factors';
import { openBox } from '../systems/gear';
import { gearFactors, gearName } from '../data/gear';
import { factorText } from '../data/factors';
import { gearBoxPicture, gearPicture } from '../render/gear-art';
import { announce, showBank, showBest, syncHUD } from '../ui/hud';
import { clearPfx } from '../render/pfx';
import { prepareGlows } from '../render/glows';

// (the stage's numbers — region, difficulty, distance, health — are in systems/stage-info.ts since 2026-12-04)
export {
  bossHealth,
  difficulty,
  enemyHealth,
  movementName,
  movementTier,
  region,
  skyStage,
  stageDistance,
} from '../systems/stage-info';
import { region } from '../systems/stage-info';
import { HEROES } from '../data/heroes';
import { settleGrowth } from '../systems/hero-growth';
import type { RunGrowth } from '../systems/hero-growth';
import { STAGE_STARS, STONE_NAMES } from '../data/growth';

export function start() {
  if (!G.loaded || !lobbyStageOpen()) return;
  seedRun();
  initAudio();
  for (const id of ['intro', 'result', 'pausePanel']) $(id).classList.add('hidden');
  $('hud').classList.remove('hidden');
  G.mode = 'play';
  G.pointer = null;
  G.keys.clear();
  Object.assign(G, createRunTransient());
  resetFx();
  clearEffects();
  clearPfx();
  clearSkillAnimations();
  clearCallouts();
  clearCrystalFlights();
  // Everything a run takes from the profile, fixed for the whole run (see core/profile.ts).
  const meta = metaSnapshot();
  G.state = createRunState(meta);
  G.player = createPlayer(W, PLAYER_Y, () => run().heroHealth[run().hero]);
  $('toast').classList.remove('show');
  showBest();
  syncHUD();
  tone(440, 0.2, 'triangle', 0.2, 880);
  // the stage on the lobby card, then the hero of the run
  run().stage = lobbyStage();
  go('hero');
}
export function pause() {
  if (G.mode === 'play') {
    G.mode = 'pause';
    G.keys.clear();
    G.pointer = null;
    $('pauseSummary').innerHTML = runSummary();
    $('pausePanel').classList.remove('hidden');
    syncHUD();
  }
}
export function resume() {
  if (G.mode === 'pause') {
    G.mode = 'play';
    $('pausePanel').classList.add('hidden');
    syncHUD();
    initAudio();
  }
}
export function end(victory = false) {
  if (G.mode !== 'play') return;
  G.mode = 'result';
  G.banner = null;
  run().victory = victory;
  if (victory) run().score += VICTORY_SCORE;
  // 정산 (systems/score.ts): the share of the 기준 점수 adds to the 골드 left, which go to the bank with the clear
  // bonus; beating the boss opens the next stage. (2026-11: the 정 score bonus and the 사 골드 bonus went with 정·사.)
  run().baseScore = Math.round(run().score);
  const b = runBonus(run().score, run().stage);
  // 거리 점수 보너스 (a factor): a share of the distance run, in metres
  const distanceBonus = Math.floor(run().distance * factor('distanceScorePct'));
  run().score = Math.round(run().score) + distanceBonus;
  const record = run().score > profile.best;
  if (record) profile.best = Math.floor(run().score);
  const kept = settle(run().coins, false, b.coinBonus),
    banked = settle(run().coins, victory, b.coinBonus),
    pct = (v: number) => Math.round(v * 100) + '%';
  // 영웅 성장 (docs/hero-growth.md): experience from the score, 돌파석 from the boss, the stage's stars (before the next
  // stage opens, so a first clear is known)
  const growth = settleGrowth({
    hero: run().hero,
    stage: run().stage,
    score: run().score,
    victory,
    bossHits: run().stats?.bossHits ?? 0,
  });
  // beating the boss opens the next stage (the lobby shows it)
  if (victory) openNextStage(run().stage);
  profile.coins += banked;
  saveProfile();
  // the result (docs/meta-progression-plan.md): the title, the score and the 골드 banked, each with its bonuses
  const row = (label: string, value: string) => `<div class="result-row"><span>${label}</span><b>${value}</b></div>`;
  const left = run().coins,
    fromTier = kept - left;
  $('resultTitle').textContent = victory ? '승리' : '전투 종료';
  $('newRecord').classList.toggle('hidden', !record);
  $('scoreRows').innerHTML =
    row('기본 점수', fmt(run().baseScore)) + (distanceBonus ? row('거리 점수 보너스', '+' + fmt(distanceBonus)) : '');
  $('finalScore').textContent = fmt(run().score);
  $('coinRows').innerHTML =
    row('획득 골드', fmt(left)) +
    (b.tier ? row(`기준 점수 달성 +${pct(b.tier)}`, `+${fmt(fromTier)}`) : '') +
    (banked > kept ? row('보스 처치', `+${fmt(banked - kept)}`) : '');
  $('bankedCoins').textContent = fmt(banked);
  $('growthRows').innerHTML = growthRows(growth, row);
  // the 장비 상자 won from the 정예 적 open now (kept even when the run is lost)
  const won = Array.from({ length: run().elite?.boxes ?? 0 }, () => openBox('elite'));
  $('gearSection').classList.toggle('hidden', !won.length);
  ($('gearBoxIcon') as HTMLImageElement).src = gearBoxPicture();
  $('gearRows').innerHTML = won
    .map(
      g =>
        `<div class="result-gear-item"><img alt="" src="${gearPicture(g.item, g.grade)}" draggable="false"><span><b>${gearName(g)}</b><em>${gearFactors(
          g,
        )
          .map(f => factorText(f.factor, f.value))
          .join(' · ')}</em></span></div>`,
    )
    .join('');
  $('resultSummary').innerHTML = runSummary();
  $('result').classList.remove('hidden');
  $('toast').classList.remove('show');
  showBest();
  syncHUD();
  G.keys.clear();
  G.pointer = null;
  tone(190, 0.4, 'triangle', 0.3, 65);
}
/** the 성장 rows of the result: experience (and levels gained), 돌파석, the stage's stars and their rewards */
function growthRows(g: RunGrowth, row: (label: string, value: string) => string) {
  const name = HEROES[g.hero].name,
    stars = g.stars.map(on => (on ? '★' : '☆')).join('');
  return (
    row(`${name} 경험치`, '+' + fmt(g.exp)) +
    (g.levels.to > g.levels.from ? row('레벨 업', `Lv ${g.levels.from} → ${g.levels.to}`) : '') +
    (g.stones ? row(STONE_NAMES[g.stones.kind], '+' + g.stones.n) : '') +
    row(
      `S${run().stage} 별${g.fresh.length ? ' · 새로 ' + g.fresh.map(i => STAGE_STARS[i].label).join(', ') : ''}`,
      `<span class="stars">${stars}</span>`,
    ) +
    g.pieces.map(id => row('별 보상', `${HEROES[id].name} 조각 +1`)).join('') +
    (g.tickets ? row('별 보상', `선택 조각권 +${g.tickets}`) : '')
  );
}
export function home() {
  G.mode = 'title';
  G.scene = 'title';
  G.banner = null;
  $('result').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('intro').classList.remove('hidden');
  showBest();
  showBank();
  showLobby();
}
export function beginStage() {
  const r = region();
  // the looping glows behind 죽창 and 운석 are rendered to frames once (render/glows.ts)
  prepareGlows();
  announce('S' + run().stage + ' · ' + r.name, josa(r.boss, '을', '를') + ' 찾아서', r.hint, r.color, 2.4);
  chime();
  syncHUD();
}
