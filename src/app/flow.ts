import { heroPictures, heroVictories } from '../core/assets';
import { playResult } from '../ui/result-fx';
import { clearEffects } from '../fx/runner';
import { run } from '../core/run';
import { resetFx } from '../render/fx-state';
import { resetSpectacle } from '../render/spectacle';
import { lobbyMode, lobbyStage, lobbyStageOpen, showLobby } from '../ui/lobby';
import { AIM, RAID, RIFT } from '../data/modes';
import { createAim } from '../systems/aim';
import { createRift } from '../systems/rift';
import { STONE_NAMES } from '../data/growth';
import { createRunState, createPlayer, createRunTransient } from '../core/run-state';
import { clearSkillAnimations } from '../render/skill-animation';
import { clearCallouts } from '../render/callout';
import { clearCrystalFlights } from '../render/crystal-art';
import { go } from './scene-flow';
import { seedRun } from '../core/rng';
import { G } from '../core/context';
import { heroLevelCap, heroOwned, metaSnapshot, openNextStage, profile, saveProfile } from '../core/profile';
import { chime, initAudio, tone } from '../core/audio';
import { $, PLAYER_Y, W } from '../core/dom';
import { clamp, fmt } from '../core/math';
import { settle } from '../data/meta';
import { STAGES, STAGE_COUNT } from '../data/stages';
import { BASELINE, tierHealth } from '../data/baseline';
import { TUNE } from '../data/tune';
import { runSummary } from '../scenes/result';
import { VICTORY_SCORE, runBonus } from '../systems/score';
import { factor } from '../systems/factors';
import { openBox } from '../systems/gear';
import { GEAR_ITEMS, gearFactors } from '../data/gear';
import { factorText } from '../data/factors';
import { GRADE_COLORS, gearBoxPicture, gearPicture } from '../render/gear-art';
import { pickupPicture } from '../core/pickup-art';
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

export function start() {
  if (!G.loaded) return;
  // (요격전 is open from the start, data/modes.ts)
  const mode = lobbyMode();
  if (mode === 'stage' && !lobbyStageOpen()) return;
  seedRun();
  initAudio();
  for (const id of ['intro', 'result', 'pausePanel']) $(id).classList.add('hidden');
  $('hud').classList.remove('hidden');
  G.mode = 'play';
  G.pointer = null;
  G.keys.clear();
  Object.assign(G, createRunTransient());
  resetFx();
  resetSpectacle();
  clearEffects();
  clearPfx();
  clearSkillAnimations();
  clearCallouts();
  clearCrystalFlights();
  // Everything a run takes from the profile, fixed for the whole run (see core/profile.ts).
  const meta = metaSnapshot();
  // 균열: no hero level or gear counts (2026-12-10 사용자: "영웅 레벨과 장비는 반영하지 않고")
  if (mode === 'rift')
    for (const id of Object.keys(meta.levels) as (keyof typeof meta.levels)[]) {
      meta.levels[id] = 1;
      meta.gear[id] = [];
    }
  G.state = createRunState(meta);
  G.player = createPlayer(W, PLAYER_Y, () => run().heroHealth[run().hero]);
  $('toast').classList.remove('show');
  // the mode and stage on the lobby card (요격전 plays stage 1's numbers), then the hero of the run
  run().mode = mode;
  run().stage = mode === 'raid' ? RAID.stage : mode === 'rift' ? RIFT.stage : mode === 'aim' ? AIM.stage : lobbyStage();
  if (mode === 'rift') run().rift = createRift();
  if (mode === 'aim') run().aim = createAim();
  showBest();
  syncHUD();
  tone(440, 0.2, 'triangle', 0.2, 880);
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
  const raid = run().mode === 'raid',
    rift = run().mode === 'rift',
    aim = run().mode === 'aim';
  // (요격전 keeps its own best; 균열's is how far it got: the waves got through, one more for its boss)
  const reached = victory ? RIFT.waves + 1 : (run().rift?.cleared ?? 0),
    record = rift
      ? reached > profile.riftBest
      : run().score > (raid ? profile.raidBest : aim ? profile.aimBest : profile.best);
  if (record && rift) profile.riftBest = reached;
  else if (record && aim) profile.aimBest = Math.floor(run().score);
  else if (record && raid) profile.raidBest = Math.floor(run().score);
  else if (record) profile.best = Math.floor(run().score);
  // (균열 gives no 골드: its reward is a hero piece, below)
  const banked = rift ? 0 : settle(run().coins, victory, b.coinBonus);
  // 영웅 성장 (docs/hero-growth.md): experience from the score, 돌파석 from the boss, the stage's stars (before the next
  // stage opens, so a first clear is known)
  // (the hero's level and experience before the run's experience, for the result's bar, ui/result-fx.ts)
  const before = { level: profile.levels[run().hero] ?? 1, exp: profile.exp[run().hero] ?? 0 };
  const growth = settleGrowth({
    hero: run().hero,
    stage: run().stage,
    score: run().score,
    victory,
    bossHits: run().stats?.bossHits ?? 0,
    mode: run().mode,
  });
  // beating the boss opens the next stage (the lobby shows it); 요격전 opens none
  if (victory && !raid && !rift && !aim) openNextStage(run().stage);
  profile.coins += banked;
  saveProfile();
  // the result (docs/archive/meta-progression-plan.md): the title, the score and the 골드 banked (their bonuses are in them)
  const row = (label: string, value: string) => `<div class="result-row"><span>${label}</span><b>${value}</b></div>`;
  // (2026-12-09 연출 점검) the hero's illustration, the title landing large, the stage's stars stamped one by one, the
  // score counting up; the rows that only repeat the total are hidden (styles/spectacle.css)
  $('result').classList.toggle('win', victory);
  // (균열 gives no experience or 골드: its level and 골드 rows are hidden)
  $('resultLevel').classList.toggle('hidden', rift);
  $('result').querySelector('.result-gold')?.classList.toggle('hidden', rift);
  // (a win shows the hero's own win picture when it has one; none does now, so its illustration)
  ($('resultHero') as HTMLImageElement).src =
    (victory ? heroVictories[run().hero] : undefined) ?? heroPictures[run().hero] ?? '';
  $('resultTitle').textContent = victory
    ? raid
      ? '요격 성공'
      : rift
        ? '균열 돌파'
        : aim
          ? '격추 성공'
          : '승리'
    : '전투 종료';
  $('resultStars').innerHTML = growth.stars
    .map((on, i) => `<i class="${on ? 'on' : ''}${growth.fresh.includes(i) ? ' new' : ''}" style="--i:${i}">★</i>`)
    .join('');
  $('newRecord').classList.toggle('hidden', !record);
  // (2026-12-09 사용자) one total each: the score's and the 골드's bonuses are already in them, not listed
  ($('resultCoinIcon') as HTMLImageElement).src = pickupPicture('coin');
  playResult({
    score: run().score,
    gold: banked,
    record,
    hero: {
      name: HEROES[run().hero].name,
      gained: heroOwned(run().hero) ? growth.exp : 0,
      from: before,
      to: { level: profile.levels[run().hero] ?? 1, exp: profile.exp[run().hero] ?? 0 },
    },
    cap: heroLevelCap(run().hero),
  });
  $('growthRows').innerHTML = growthRows(growth, row);
  // the 장비 상자 won from the 정예 적 open now (kept even when the run is lost)
  const won = Array.from({ length: run().elite?.boxes ?? 0 }, () => openBox('elite'));
  $('gearSection').classList.toggle('hidden', !won.length);
  ($('gearBoxIcon') as HTMLImageElement).src = gearBoxPicture();
  // each piece: its picture in its grade's frame, its stars, its name and every factor it gives (ui/result-fx.ts lands
  // them one by one)
  $('gearRows').innerHTML = won
    .map(
      (g, i) =>
        `<div class="result-gear-item" style="--grade:${GRADE_COLORS[g.grade - 1]};--i:${i}"><span class="gear-art"><img alt="" src="${gearPicture(g.item, g.grade)}" draggable="false"></span><div><span class="gear-stars" aria-label="${g.grade}성">${'★'.repeat(g.grade)}</span><b>${GEAR_ITEMS[g.item].name}</b><ul>${gearFactors(
          g,
        )
          .map(f => `<li>${factorText(f.factor, f.value)}</li>`)
          .join('')}</ul></div></div>`,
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
/** the 성장 rows of the result, short (2026-12-08 사용자: "UI들에 너무 텍스트가 많아"): experience with the levels gained,
 *  then the stage's stars (new ones lit), or in 요격전 the 돌파석 won */
function growthRows(g: RunGrowth, row: (label: string, value: string) => string) {
  // 균열: no experience; a hero piece for beating its boss
  if (run().mode === 'rift')
    return g.piece
      ? row('영웅 조각', `${HEROES[g.piece.hero].name} +1${g.piece.joined ? ' · 합류' : ''}`)
      : row('영웅 조각', g.piece === null ? '모든 영웅이 최고 성급' : '보스를 잡으면');
  const exp = row(
    '경험치',
    `+${fmt(g.exp)}${g.levels.to > g.levels.from ? ` · Lv ${g.levels.from}→${g.levels.to}` : ''}`,
  ).replace('result-row', 'result-row exp-row');
  // (조준전 gives 요격전's 돌파석)
  if (run().mode === 'raid' || run().mode === 'aim')
    return (
      exp +
      (g.stones.length
        ? g.stones
            .map(s =>
              row(
                `<i class="stone-gem ${s.stone}"></i>${STONE_NAMES[s.stone]}`,
                `+${s.n} <small>보유 ${profile.stones[s.stone]}</small>`,
              ).replace('result-row', 'result-row stone-row'),
            )
            .join('')
        : row('돌파석', '보스를 잡으면').replace('result-row', 'result-row stone-row none'))
    );
  const stars = g.stars.map((on, i) => (on ? `<i class="${g.fresh.includes(i) ? 'new' : ''}">★</i>` : '☆')).join('');
  return (
    exp + row(`S${run().stage} 별`, `<span class="stars">${stars}</span>`).replace('result-row', 'result-row stars-row')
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
  if (run().mode === 'raid') announce(RAID.name, '편대를 요격하라', '', r.color, 2);
  else if (run().mode === 'rift') announce(RIFT.name, `${RIFT.waves}개의 웨이브를 버텨라`, '', r.color, 2);
  else if (run().mode === 'aim') announce(AIM.name, '조준해서 편대를 격추하라', '', r.color, 2);
  else announce('STAGE ' + run().stage, r.name, '', r.color, 2);
  chime();
  syncHUD();
}
