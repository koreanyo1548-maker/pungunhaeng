// 뽑기 screen (2026-11-30 정리): 뽑기 and the 골드 held on one line at the top, ✕ at the bottom right, then two sections, 영웅 뽑기 and
// 장비 상자, each with a line on what it gives and its 1회 / 10회 buttons (the price beside a coin). What came out is
// shown over the screen (확인 closes it, 한 번 더 repeats the same draw). Opened from the lobby. The save-code handlers
// at the end belong to 설정 (index.html #settings).
import type { HeroId } from '../data/roster';
import { pickupPicture } from '../core/pickup-art';
import { ambientPictures } from '../core/ambient-art';
import { heroPictures } from '../core/assets';
import { chime, tone } from '../core/audio';
import { $ } from '../core/dom';
import { fmt } from '../core/math';
import { exportCode, importCode, profile } from '../core/profile';
import { HEROES } from '../data/heroes';
import { DRAW_COST, DRAW_TEN_COST, PIECE_STEPS } from '../data/meta';
import { draw, drawable } from '../systems/gacha';
import type { Drawn } from '../systems/gacha';
import { showBank, showBest } from '../ui/hud';
import { showLobby } from '../ui/lobby';
import { BOX_ODDS, GEAR_BOX_COST, gearFactors, gearName } from '../data/gear';
import type { Gear } from '../data/gear';
import { factorText } from '../data/factors';
import { gearPicture, GRADE_COLORS } from '../render/gear-art';
import { buyBoxes } from '../systems/gear';

/** a price: the coin and the amount */
const price = (n: number) => `<span class="gacha-price"><img src="${pickupPicture('coin')}" alt="">${fmt(n)}</span>`;

/** a 장비 상자 result: the piece, its 등급 and what it gives */
function gearResult(g: Gear) {
  return `<div class="tile draw-result${g.grade >= 3 ? ' up' : ''}" style="--c:${GRADE_COLORS[g.grade - 1]}"><span class="tile-art"><img alt="" src="${gearPicture(g.item, g.grade)}" draggable="false"></span><b>${gearName(g)}</b><small class="draw-what">${gearFactors(
    g,
  )
    .map(f => factorText(f.factor, f.value))
    .join(' · ')}</small></div>`;
}

/** a 영웅 result: the hero, what the piece did (joined, a new 성급, or one more piece) and the pieces now */
function result(d: Drawn) {
  const h = HEROES[d.id as HeroId],
    next = PIECE_STEPS[d.to];
  const what = d.from === 0 ? '새 영웅 합류' : d.to > d.from ? `★${d.to} 달성` : '조각 +1';
  return `<div class="tile draw-result${d.to > d.from ? ' up' : ''}" style="--c:${h.color}"><span class="tile-art"><img alt="" src="${heroPictures[d.id]}" draggable="false"></span><b>${h.name}</b><small class="draw-what">${what}</small><small class="piece-count"><img class="piece-icon" src="${ambientPictures['hero-piece']}" alt="" draggable="false">조각 ${d.pieces}${next ? '/' + next : ''}</small></div>`;
}

/** the last draw, for 한 번 더 */
let again: { cost: number; can: () => boolean; run: () => void } | null = null;

function render() {
  $('gachaBank').innerHTML = `<img src="${pickupPicture('coin')}" alt=""><b>${fmt(profile.coins)}</b>`;
  ($('drawOne') as HTMLButtonElement).disabled = drawable(1) < 1;
  ($('drawTen') as HTMLButtonElement).disabled = !canTen();
  ($('boxOne') as HTMLButtonElement).disabled = profile.coins < GEAR_BOX_COST;
  ($('boxTen') as HTMLButtonElement).disabled = profile.coins < GEAR_BOX_COST * 10;
  ($('saveCode') as HTMLTextAreaElement).value = exportCode();
  if (again) {
    $('gachaAgain').innerHTML = `한 번 더 ${price(again.cost)}`;
    ($('gachaAgain') as HTMLButtonElement).disabled = !again.can();
  }
}
const canTen = () => drawable(10) >= 10 && profile.coins >= DRAW_TEN_COST;

/** what came out, over the screen */
function reveal(title: string, tiles: string[]) {
  chime();
  $('gachaShowTitle').textContent = title;
  $('gachaResults').innerHTML = tiles.join('');
  $('gachaResults').classList.toggle('single', tiles.length === 1);
  $('gachaShow').classList.remove('hidden');
  render();
  ($('gachaOk') as HTMLButtonElement).focus({ preventScroll: true });
}
const refuse = () => tone(140, 0.12, 'square', 0.06, 90);

function drawHeroes(n: 1 | 10) {
  const got = n === 1 ? draw(1) : draw(10, DRAW_TEN_COST);
  if (!got) return refuse();
  again = {
    cost: n === 1 ? DRAW_COST : DRAW_TEN_COST,
    can: n === 1 ? () => drawable(1) >= 1 : canTen,
    run: () => drawHeroes(n),
  };
  reveal(`영웅 뽑기 ${n}회`, got.map(result));
}
function openBoxes(n: 1 | 10) {
  const got = buyBoxes(n);
  if (!got) return refuse();
  again = {
    cost: GEAR_BOX_COST * n,
    can: () => profile.coins >= GEAR_BOX_COST * n,
    run: () => openBoxes(n),
  };
  reveal(`장비 상자 ${n}회`, got.map(gearResult));
}
function hideShow() {
  $('gachaShow').classList.add('hidden');
}

export function openGacha() {
  $('saveMsg').textContent = '';
  $('gachaResults').innerHTML = '';
  hideShow();
  again = null;
  const odds = BOX_ODDS.shop.map((p, i) => `${'★'.repeat(i + 1)} ${Math.round(p * 100)}%`).join(' · ');
  $('gachaHeroNote').textContent = '영웅 조각 1개. 처음 1개면 합류하고, 모으면 성급이 오른다.';
  $('gachaGearNote').textContent = `장비 1개. 등급 ${odds}`;
  $('drawOne').innerHTML = `1회${price(DRAW_COST)}`;
  $('drawTen').innerHTML = `10회${price(DRAW_TEN_COST)}`;
  $('boxOne').innerHTML = `1회${price(GEAR_BOX_COST)}`;
  $('boxTen').innerHTML = `10회${price(GEAR_BOX_COST * 10)}`;
  render();
  $('gacha').classList.remove('hidden');
  $('gacha').querySelector('.panel').scrollTop = 0;
}
function closeGacha() {
  hideShow();
  $('gacha').classList.add('hidden');
  showBank();
}

$('drawOne').onclick = () => drawHeroes(1);
$('drawTen').onclick = () => drawHeroes(10);
$('boxOne').onclick = () => openBoxes(1);
$('boxTen').onclick = () => openBoxes(10);
$('gachaOk').onclick = hideShow;
$('gachaAgain').onclick = () => again?.run();
$('openGacha').onclick = openGacha;
// ✕ (bottom right, as on every screen) goes back one step: the results first, then the screen
$('gachaClose').onclick = () => ($('gachaShow').classList.contains('hidden') ? closeGacha() : hideShow());
$('saveCopy').onclick = async () => {
  const box = $('saveCode') as HTMLTextAreaElement;
  box.value = exportCode();
  box.select();
  try {
    await navigator.clipboard.writeText(box.value);
    $('saveMsg').textContent = '복사했어요.';
  } catch {
    $('saveMsg').textContent = '복사가 막혀 있어요. 위 코드를 직접 길게 눌러 복사하세요.';
  }
};
$('saveLoad').onclick = () => {
  const ok = importCode(($('saveCode') as HTMLTextAreaElement).value);
  $('saveMsg').textContent = ok ? '불러왔어요.' : '이 게임의 저장 코드가 아니에요.';
  if (ok) {
    showBest();
    showBank();
    showLobby();
    render();
  }
};
