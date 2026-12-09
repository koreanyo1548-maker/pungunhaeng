// The lobby (title screen, docs/meta-progression-plan.md): the hero of the next run and the stage card, each turned
// with its arrows. The stage card shows the stages opened and the next locked one; it opens on the highest open stage.
// The hero arrows go through the heroes owned (2026-11-30: the hero is chosen here; the 영웅 고르기 screen after 출전
// was removed), and the hero shown is kept as profile.formation. 출전 sets out with that hero to the stage on the card
// (app/flow.ts start).
// (2026-12-09) The tabs above the card pick the mode (data/modes.ts): 스테이지, or 요격전, the 돌파석 mode, open from
// the start and played on stage 1's numbers; its card shows the 돌파석 its boss gives. The tab is kept as profile.mode.
import { $ } from '../core/dom';
import { heroPictures } from '../core/assets';
import { fmt } from '../core/math';
import { heroOwned, loadProfile, profile, saveProfile, stageStarsOf, totalStars } from '../core/profile';
import { STAGE_STARS, STONE_NAMES } from '../data/growth';
import { MODE_IDS, RAID } from '../data/modes';
import type { ModeId } from '../data/modes';
import { HEROES } from '../data/heroes';
import { PLAYABLE_HEROES } from '../data/meta';
import type { HeroId } from '../data/meta';
import { showBank, showBest } from './hud';
import { STAGES, STAGE_COUNT } from '../data/stages';

let shown = 1;

/** the stage on the lobby card (1 to 6) */
export const lobbyStage = () => shown;
/** the mode on the tabs */
export const lobbyMode = (): ModeId => profile.mode;
/** the stage on the card is open (강호에 나서기 can set out) */
export const lobbyStageOpen = () => shown <= profile.stages;
/** the last stage the arrows reach: the opened ones and the next locked one */
const lastShown = () => Math.min(STAGE_COUNT, profile.stages + 1);

/** the 요격전 card: stage 1's numbers, the 돌파석 its boss gives and the mode's best */
function drawRaid() {
  const st = STAGES[RAID.stage - 1];
  $('stageCard').classList.remove('locked');
  $('stageCard').classList.add('raid');
  // (the 돌파석 on the top line, where a stage shows its stars: the card's lower line is hidden in the lobby's art)
  $('stageCard').innerHTML =
    `<span class="raid-reward" aria-label="보스 처치 보상">${RAID.stones
      .map(
        s =>
          `<span class="raid-stone" title="${STONE_NAMES[s.stone]} ×${s.n}"><i class="stone-gem ${s.stone}"></i>×${s.n}</span>`,
      )
      .join('')}</span>` +
    `<span class="stage-no">${RAID.name} · S${RAID.stage} 난이도</span><h3>편대 요격</h3>` +
    `<p>보스 <b>${st.boss}</b> · 처치하면 ${RAID.stones.map(s => `${STONE_NAMES[s.stone]} ×${s.n}`).join(', ')}</p>`;
  ($('stagePrev') as HTMLButtonElement).disabled = ($('stageNext') as HTMLButtonElement).disabled = true;
  $('stageDots').innerHTML = '';
  $('introBest').textContent = '최고 기록 ' + fmt(profile.raidBest);
  const start = $('start') as HTMLButtonElement;
  start.disabled = false;
  start.classList.remove('off');
}

function draw() {
  for (const id of MODE_IDS) {
    const tab = $(id === 'stage' ? 'modeStage' : 'modeRaid');
    tab.classList.toggle('on', id === profile.mode);
    tab.setAttribute('aria-selected', String(id === profile.mode));
  }
  $('intro').classList.toggle('raid-mode', profile.mode === 'raid');
  if (profile.mode === 'raid') return drawRaid();
  $('stageCard').classList.remove('raid');
  $('introBest').textContent = '최고 기록 ' + fmt(profile.best);
  const st = STAGES[shown - 1],
    locked = !lobbyStageOpen();
  $('stageCard').classList.toggle('locked', locked);
  // (2026-12-08) the stage's three stars and every stage's (docs/hero-growth.md)
  const stars = `<span class="stage-stars" aria-label="별 ${stageStarsOf(shown).filter(Boolean).length}개">${stageStarsOf(
    shown,
  )
    .map(on => (on ? '★' : '☆'))
    .join('')}<small>${totalStars()}/${STAGE_COUNT * STAGE_STARS.length}</small></span>`;
  $('stageCard').innerHTML =
    (locked ? `<span class="stage-lock">잠김 · S${shown - 1} 보스를 잡으면 열림</span>` : stars) +
    `<span class="stage-no">S${shown} · ${st.world === 2 ? '하늘' : '땅'}</span><h3>${st.name}</h3><p>보스 <b>${st.boss}</b> · ${fmt(st.distance)}m</p>`;
  ($('stagePrev') as HTMLButtonElement).disabled = shown <= 1;
  ($('stageNext') as HTMLButtonElement).disabled = shown >= lastShown();
  $('stageDots').innerHTML = Array.from(
    { length: lastShown() },
    (_, i) => `<i class="${i + 1 === shown ? 'on' : ''}"></i>`,
  ).join('');
  const start = $('start') as HTMLButtonElement;
  start.disabled = locked;
  start.classList.toggle('off', locked);
}

const ownedHeroes = (): HeroId[] => PLAYABLE_HEROES.filter(id => heroOwned(id));
/** the hero of the next run: the one shown in the lobby (the last run's, or the first owned) */
export function lobbyHero(): HeroId {
  const owned = ownedHeroes(),
    last = profile.formation[0];
  return last && owned.includes(last) ? last : (owned[0] ?? 'pungun');
}
function drawHero() {
  const hero = lobbyHero(),
    img = $('heroArt') as HTMLImageElement,
    many = ownedHeroes().length > 1;
  img.src = heroPictures[hero];
  img.alt = `출전 영웅 ${HEROES[hero].name}`;
  // the second portrait of the old 편대 stays hidden
  ($('heroArt2') as HTMLImageElement).hidden = true;
  $('heroPickName').textContent = HEROES[hero].name;
  // with one hero owned there is nothing to turn
  $('heroPrev').hidden = $('heroNext').hidden = !many;
}
function turnHero(dir: number) {
  const owned = ownedHeroes();
  if (owned.length < 2) return;
  const i = owned.indexOf(lobbyHero());
  profile.formation = [owned[(i + dir + owned.length) % owned.length]];
  saveProfile();
  drawHero();
}

/** The lobby as it opens: the hero of the next run and the highest open stage. */
export function showLobby() {
  shown = Math.min(profile.stages, STAGE_COUNT);
  drawHero();
  draw();
}

function pickMode(mode: ModeId) {
  if (profile.mode === mode) return;
  profile.mode = mode;
  saveProfile();
  draw();
}
$('modeStage').onclick = () => pickMode('stage');
$('modeRaid').onclick = () => pickMode('raid');
$('heroPrev').onclick = () => turnHero(-1);
$('heroNext').onclick = () => turnHero(1);
$('stagePrev').onclick = () => {
  if (shown > 1) shown--;
  draw();
};
$('stageNext').onclick = () => {
  if (shown < lastShown()) shown++;
  draw();
};

// 데이터 초기화: the first tap asks (the button says so for 3 s), the second wipes the profile (골드, heroes, levels,
// 호감도, stages, best score and party) back to a new save.
let resetArmed = 0;
$('resetData').onclick = () => {
  const button = $('resetData');
  if (!resetArmed) {
    button.textContent = '정말 초기화? 한 번 더';
    button.classList.add('armed');
    resetArmed = window.setTimeout(() => {
      resetArmed = 0;
      button.textContent = '데이터 초기화';
      button.classList.remove('armed');
    }, 3000);
    return;
  }
  clearTimeout(resetArmed);
  resetArmed = 0;
  button.textContent = '데이터 초기화';
  button.classList.remove('armed');
  loadProfile({});
  showBest();
  showBank();
  showLobby();
};
