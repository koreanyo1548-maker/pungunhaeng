// 상점 screen (2026-12-09, docs/shop.md; it replaced 뽑기): 상점 and the 골드 held on one line at the top, ✕ at the bottom
// right, six offers three to a row (영웅 조각 ×2, 장비 ×2, 돌파석 ×2: a big picture, what it is, the price as the
// button), then 새로고침 (free once an hour, with the countdown; else 골드). A purchase stamps 구매 완료 on its offer and
// says what it gave on the line below; a 새로고침 lands six new offers one after another. Opened from the lobby.
import { ambientPictures } from '../core/ambient-art';
import { heroPictures } from '../core/assets';
import { chime, tone } from '../core/audio';
import { $ } from '../core/dom';
import { fmt } from '../core/math';
import { pickupPicture } from '../core/pickup-art';
import { profile } from '../core/profile';
import { factorText } from '../data/factors';
import { GEAR_ITEMS, gearFactors, gearName } from '../data/gear';
import { STONE_NAMES } from '../data/growth';
import { HEROES } from '../data/heroes';
import { PIECE_STEPS, PIECES_MAX, pieceLevel } from '../data/meta';
import { SHOP_REFRESH_COST, offerPrice } from '../data/shop';
import type { ShopOffer } from '../data/shop';
import { GRADE_COLORS, gearPicture } from '../render/gear-art';
import { buy, buyBlock, freeIn, refreshShop, shopOffers } from '../systems/shop';
import type { Bought } from '../systems/shop';
import { showBank } from '../ui/hud';

const coin = () => `<img src="${pickupPicture('coin')}" alt="">`;
/** mm:ss (or h:mm:ss) of ms */
export function clock(ms: number) {
  const s = Math.ceil(ms / 1000),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    pad = (n: number) => String(n).padStart(2, '0');
  return (h ? `${h}:${pad(m)}` : `${m}`) + `:${pad(s % 60)}`;
}

/** an offer: its kind, picture (and how many), name, a line on it, and the price as its button */
function offer(o: ShopOffer, i: number) {
  const block = buyBlock(i),
    label = block && block !== '골드 부족' ? block : `${coin()}${fmt(offerPrice(o))}`,
    button = `<button class="primary shop-buy" data-buy="${i}" ${block ? 'disabled' : ''}>${label}</button>`,
    sold = o.sold ? '<span class="shop-stamp">구매 완료</span>' : '';
  if (o.kind === 'hero') {
    const h = HEROES[o.hero],
      pieces = profile.heroes[o.hero],
      stars = pieceLevel(pieces),
      next = PIECE_STEPS[stars];
    const line = !pieces ? '1개면 합류' : `★${stars} · 조각 ${pieces}${next ? '/' + next : ''}`;
    return `<div class="shop-offer${o.sold ? ' sold' : ''}" style="--c:${h.color}"><span class="shop-kind">영웅 조각</span><span class="shop-art hero"><img src="${heroPictures[o.hero]}" alt="" draggable="false"><em class="shop-count"><img class="piece-icon" src="${ambientPictures['hero-piece']}" alt="">×${o.n}</em></span><b>${h.name}</b><small>${line}</small>${button}${sold}</div>`;
  }
  if (o.kind === 'gear') {
    const g = { uid: 0, item: o.item, grade: o.grade, plus: 0 },
      what = gearFactors(g)
        .map(f => factorText(f.factor, f.value))
        .join(' · ');
    return `<div class="shop-offer${o.sold ? ' sold' : ''}" style="--c:${GRADE_COLORS[o.grade - 1]}"><span class="shop-kind">장비 <span class="stars">${'★'.repeat(o.grade)}</span></span><span class="shop-art"><img src="${gearPicture(o.item, o.grade)}" alt="" draggable="false"></span><b>${GEAR_ITEMS[o.item].name}</b><small>${what}</small>${button}${sold}</div>`;
  }
  if (o.kind === 'stone')
    return `<div class="shop-offer${o.sold ? ' sold' : ''}" style="--c:${o.stone === 'low' ? '#8ef2ff' : '#ffb8f4'}"><span class="shop-kind">돌파석</span><span class="shop-art"><i class="stone-gem ${o.stone}"></i><em class="shop-count">×${o.n}</em></span><b>${STONE_NAMES[o.stone]}</b><small>한계 돌파 재료 · 보유 ${profile.stones[o.stone]}</small>${button}${sold}</div>`;
  return `<div class="shop-offer sold"><span class="shop-kind">영웅 조각</span><span class="shop-art"></span><b>모두 최대 성급</b><small></small>${button}</div>`;
}

function renderTimer() {
  const wait = freeIn(),
    btn = $('shopRefresh') as HTMLButtonElement;
  $('shopTimer').innerHTML = wait
    ? `무료 새로고침까지 <b>${clock(wait)}</b>`
    : '<b>무료 새로고침 가능</b> · 1시간에 1번';
  btn.classList.toggle('free', !wait);
  btn.innerHTML = wait ? `새로고침 ${coin()}${fmt(SHOP_REFRESH_COST)}` : '무료 새로고침';
  btn.disabled = !!wait && profile.coins < SHOP_REFRESH_COST;
}
function render() {
  $('shopBank').innerHTML = `${coin()}<b>${fmt(profile.coins)}</b>`;
  $('shopGrid').innerHTML = shopOffers().map(offer).join('');
  renderTimer();
}
/** restart a CSS animation class */
function replay(el: Element, cls: string) {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}

/** what a purchase gave, in a line */
function said(b: Bought) {
  if (b.kind === 'hero') {
    const name = HEROES[b.hero].name;
    if (b.from === 0) return `${name} 합류!`;
    if (b.to > b.from) return `${name} ★${b.to} 달성!`;
    return `${name} 조각 +1 (${b.pieces}${b.pieces < PIECES_MAX ? '/' + PIECE_STEPS[b.to] : ''})`;
  }
  if (b.kind === 'gear') return `${gearName(b.gear)} 획득`;
  return `${STONE_NAMES[b.stone.stone]} +${b.stone.n} (보유 ${profile.stones[b.stone.stone]})`;
}
const refuse = () => tone(140, 0.12, 'square', 0.06, 90);

function buySlot(i: number) {
  const got = buy(i);
  if (!got) return refuse();
  chime();
  $('shopGrid').classList.remove('rolled');
  render();
  const tile = $('shopGrid').children[i];
  if (tile) replay(tile, 'just');
  $('shopMsg').textContent = said(got);
  showBank();
}
function refresh() {
  const paid = refreshShop();
  if (!paid) return refuse();
  tone(520, 0.12, 'triangle', 0.08, 880);
  render();
  replay($('shopGrid'), 'rolled');
  $('shopMsg').textContent = paid === 'free' ? '무료 새로고침' : `새로고침 · ${fmt(SHOP_REFRESH_COST)} 골드`;
  showBank();
}

let ticking = 0;
export function openShop() {
  $('shopMsg').textContent = '';
  $('shopGrid').classList.remove('rolled');
  render();
  $('shop').classList.remove('hidden');
  $('shop').querySelector('.panel')!.scrollTop = 0;
  clearInterval(ticking);
  ticking = window.setInterval(renderTimer, 1000);
}
function closeShop() {
  clearInterval(ticking);
  $('shop').classList.add('hidden');
  showBank();
}

$('shopGrid').onclick = (e: MouseEvent) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-buy]');
  if (b && !b.disabled) buySlot(Number(b.dataset.buy));
};
$('shopRefresh').onclick = refresh;
$('openShop').onclick = openShop;
$('shopClose').onclick = closeShop;
