// 영웅 화면 (2026-11-30, the user's wireframe; docs/concept-ui.md): one hero at a time over the whole game area.
//   - The base: the name with the level and the 성급 stars at the top, the hero's picture large in the middle, arrows
//     on both sides to the previous and next hero, and at the bottom the 레벨, 장비 and 성급 buttons.
//   - ← at the top left goes back one step, as on the other screens (뽑기, 설정, the gear dialog) and as Escape: a
//     sheet first, then the screen. (2026-11-30: it was a ✕ beside the three buttons.)
//   - A button raises its sheet from the bottom over the picture (the name and stars stay above it); ✕ in the
//     sheet's top right corner, the same place on every sheet, lowers it.
//   - 장비 sheet: the four slots the hero wears (a slot narrows the list to its kind), the sum of what is worn, and
//     the gear held. A piece in the list opens the gear dialog (scenes/gear-screen.ts: its picture, 등급, effects,
//     equip, 강화, 인챈트); the last one opened is framed in red. (2026-11-30: the info box above the slots was
//     removed: it opened the dialog from the top, out of order with picking from the list.)
// Opened from the 캐릭터 menu (scenes/roster.ts). Presentation only: level-ups and gear go through core/profile.
import { heroPictures } from '../core/assets';
import { $ } from '../core/dom';
import { fmt } from '../core/math';
import {
  equippedGear,
  gearOf,
  heroLevelCap,
  heroOwned,
  heroStars,
  levelUp,
  levelUpCost,
  profile,
  wearer,
} from '../core/profile';
import { BLASTS } from '../data/blasts';
import { addFactors, factorText } from '../data/factors';
import type { Factors, FactorId } from '../data/factors';
import { GEAR_ITEMS, GRADE_MAX, SLOTS, SLOT_INFO, gearFactors } from '../data/gear';
import type { Gear, Slot } from '../data/gear';
import { HEROES } from '../data/heroes';
import { LEVEL_MAX, LEVELS_PER_STAR, PIECE_STEPS, PLAYABLE_HEROES, starText } from '../data/meta';
import type { HeroId } from '../data/meta';
import { TUNE } from '../data/tune';
import { GRADE_COLORS, gearPicture, slotPicture } from '../render/gear-art';
import { shotPicture } from '../render/projectiles';
import { refreshCollection } from '../ui/collection';
import { showBank } from '../ui/hud';
import { openGearFor } from './gear-screen';

type Sheet = 'level' | 'gear' | 'stars' | null;
const SHEETS: { id: Exclude<Sheet, null>; label: string }[] = [
  { id: 'level', label: '레벨' },
  { id: 'gear', label: '장비' },
  { id: 'stars', label: '성급' },
];

let hero: HeroId = 'pungun',
  sheet: Sheet = null,
  /** the gear picked on the 장비 sheet, and the slot the list is narrowed to */
  picked: number | null = null,
  slotFilter: Slot | null = null,
  /** the sheet rises (animates) only when it opens, not on every redraw */
  rising = false;

const attackAt = (level: number) => TUNE.attack + level - 1;
/** the heroes the arrows go through: joined first, then the rest (the 영웅 grid's order) */
const order = (): HeroId[] => [...PLAYABLE_HEROES].sort((a, b) => Number(heroOwned(b)) - Number(heroOwned(a)));
/** ★★☆ for a piece of gear: its 등급 of GRADE_MAX */
const gradeStars = (g: Gear) => '★'.repeat(g.grade) + '☆'.repeat(GRADE_MAX - g.grade);
const gearTitle = (g: Gear) => `${GEAR_ITEMS[g.item].name}${g.plus ? ` +${g.plus}` : ''}`;

function root() {
  let el = document.getElementById('heroScreen');
  if (!el) {
    el = document.createElement('div');
    el.id = 'heroScreen';
    el.className = 'overlay modal hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'heroScreenName');
    // under the gear dialog, which is added after #detail
    $('detail').before(el);
    el.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || document.getElementById('gearDetail')?.classList.contains('hidden') === false) return;
      e.preventDefault();
      e.stopPropagation();
      if (sheet) setSheet(null);
      else closeHeroScreen();
    });
  }
  return el;
}

export function openHeroScreen(id: HeroId) {
  hero = id;
  sheet = null;
  picked = null;
  slotFilter = null;
  root().classList.remove('hidden');
  render();
  root().querySelector<HTMLButtonElement>('[data-act="close"]')?.focus({ preventScroll: true });
}
export function closeHeroScreen() {
  root().classList.add('hidden');
  refreshCollection();
}
function setSheet(s: Sheet) {
  rising = !!s && s !== sheet;
  sheet = s;
  render();
  rising = false;
}
function step(dir: number) {
  const list = order(),
    i = list.indexOf(hero);
  hero = list[(i + dir + list.length) % list.length];
  picked = null;
  slotFilter = null;
  // a locked hero has no level or gear to show
  if (!heroOwned(hero) && sheet !== 'stars') sheet = null;
  render();
}

function render() {
  const h = HEROES[hero],
    owned = heroOwned(hero),
    stars = heroStars(hero);
  root().innerHTML = `<div class="panel hero-screen${sheet ? ' sheet-open' : ''}${owned ? '' : ' locked'}" style="--c:${h.color}">
    <button class="screen-back" data-act="close" aria-label="돌아가기">←</button>
    <header class="hero-screen-head"><h2 id="heroScreenName">${h.name}${owned ? ` <small>Lv ${profile.levels[hero]}</small>` : ''}</h2><span class="hero-screen-stars" aria-label="성급 ${stars}">${starText(stars)}</span></header>
    <div class="hero-screen-art"><img src="${heroPictures[hero]}" alt="" draggable="false">${owned ? '' : '<em>잠김 · 뽑기로 합류</em>'}</div>
    <button class="hero-arrow prev" data-act="prev" aria-label="이전 영웅">‹</button>
    <button class="hero-arrow next" data-act="next" aria-label="다음 영웅">›</button>
    <nav class="hero-screen-menu">${SHEETS.map(s => `<button data-sheet="${s.id}" aria-pressed="${sheet === s.id}" ${!owned && s.id !== 'stars' ? 'disabled' : ''}>${s.label}</button>`).join('')}</nav>
    ${sheet ? `<section class="hero-sheet sheet-${sheet}${rising ? ' rising' : ''}" aria-label="${SHEETS.find(s => s.id === sheet)!.label}"><button class="hero-sheet-x" data-act="sheet-close" aria-label="패널 닫기">✕</button>${sheetHtml()}</section>` : ''}
  </div>`;
  bind();
}

function sheetHtml() {
  if (sheet === 'gear') return gearSheet();
  if (sheet === 'level') return levelSheet();
  return starSheet();
}

// ---------------------------------------------------------------- 레벨
function levelSheet() {
  const h = HEROES[hero],
    level = profile.levels[hero],
    cap = heroLevelCap(hero),
    cost = levelUpCost(hero),
    L = Math.max(0, heroStars(hero) - 1),
    blast = BLASTS[h.blast ?? 'clear'];
  const button =
    cost === null
      ? '<button class="primary" disabled>최대 레벨</button>'
      : `<button class="primary" data-act="levelup" ${profile.coins < cost ? 'disabled' : ''}>레벨업 · ${fmt(cost)}</button><small class="hero-sheet-note">Lv ${level} → ${level + 1} · 공격력 ${attackAt(level)} → ${attackAt(level + 1)} · 지닌 재화 ${fmt(profile.coins)}</small>`;
  return `<div class="hero-sheet-top"><div class="hero-sheet-info"><img src="${shotPicture(hero)}" alt=""><div><b>Lv ${level} / ${cap}</b><p>공격력 ${attackAt(level)} · ${h.projectile} 한 번에 1발</p></div></div></div>
    <div class="hero-sheet-body"><p><b>필살기 「${blast.name}」</b> ${blast.desc}</p>${h.trait ? `<p><b>특성 「${h.trait.name}」</b> ${h.trait.desc(L)}</p>` : ''}${button}</div>`;
}

// ---------------------------------------------------------------- 성급
function starSheet() {
  const h = HEROES[hero],
    stars = heroStars(hero),
    pieces = profile.heroes[hero],
    goal = stars >= LEVEL_MAX ? pieces : PIECE_STEPS[stars];
  const progress = !stars
    ? '조각 0 / 1 · 1개면 합류 (뽑기)'
    : stars >= LEVEL_MAX
      ? `조각 ${pieces} · 최고 성급`
      : `조각 ${pieces} / ${goal} · 다음 성급까지 ${goal - pieces}개`;
  return `<div class="hero-sheet-top"><div class="hero-sheet-info"><div><b>${starText(stars)}</b><p>${progress}</p></div></div></div>
    <ol class="hero-sheet-track">${PIECE_STEPS.map(
      (need, i) =>
        `<li class="${i + 1 < stars ? 'done' : i + 1 === stars ? 'current' : 'next'}"><b>★${i + 1}</b><span>조각 ${need}개 · ${i ? '' : '합류 · '}최대 Lv ${(i + 1) * LEVELS_PER_STAR}${h.trait ? ' · ' + h.trait.desc(i) : ''}</span></li>`,
    ).join('')}</ol>`;
}

// ---------------------------------------------------------------- 장비
function gearSheet() {
  // (2026-11-30: no info box above the slots any more; a piece in the list opens its dialog at once)
  const worn = equippedGear(hero);
  const slots = SLOTS.map(slot => {
    const s = gearOf(profile.equipped[hero][slot]);
    return `<button class="hero-gear-slot${slotFilter === slot ? ' on' : ''}" data-slot="${slot}" style="--grade:${s ? GRADE_COLORS[s.grade - 1] : '#5d566e'}" aria-label="${SLOT_INFO[slot].name}: ${s ? gearTitle(s) : '비어 있음'}" aria-pressed="${slotFilter === slot}"><img src="${s ? gearPicture(s.item, s.grade) : slotPicture(slot)}" alt=""></button>`;
  }).join('');
  const list = profile.gear
    .filter(x => !slotFilter || GEAR_ITEMS[x.item].slot === slotFilter)
    .sort((a, b) => b.grade - a.grade || b.plus - a.plus || a.uid - b.uid);
  const sum: Factors = {};
  for (const x of worn) addFactors(sum, gearFactors(x));
  const total =
    Object.entries(sum)
      .map(([f, v]) => factorText(f as FactorId, v!))
      .join(' · ') || '착용한 장비가 없습니다';
  const empty = !profile.gear.length
    ? '장비가 없습니다. 정예 적 보상이나 뽑기의 장비 상자로 얻을 수 있어요.'
    : '이 부위의 장비가 없습니다.';
  return `<div class="hero-gear-row"><div class="hero-gear-slots">${slots}</div></div>
    <p class="hero-gear-total" title="착용 효과 합계">${total}</p>
    <div class="hero-gear-list">${list
      .map(
        x =>
          `<button class="hero-gear-item${x.uid === picked ? ' picked' : ''}" data-gear="${x.uid}" style="--grade:${GRADE_COLORS[x.grade - 1]}" aria-label="${gearTitle(x)} ${gradeStars(x)}${wearer(x.uid) ? ' · 착용 중' : ''}"><img src="${gearPicture(x.item, x.grade)}" alt="">${x.plus ? `<i>+${x.plus}</i>` : ''}${wearer(x.uid) ? '<em>E</em>' : ''}</button>`,
      )
      .join('')}${!list.length ? `<p class="hero-gear-empty">${empty}</p>` : ''}</div>`;
}

function bind() {
  const el = root();
  el.querySelector('.panel')!.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act],[data-sheet],[data-slot],[data-gear]');
    if (!b || (b as HTMLButtonElement).disabled) return;
    if (b.dataset.sheet) return setSheet(sheet === b.dataset.sheet ? null : (b.dataset.sheet as Sheet));
    if (b.dataset.slot) {
      const slot = b.dataset.slot as Slot;
      slotFilter = slotFilter === slot ? null : slot;
      return render();
    }
    if (b.dataset.gear) {
      // a piece in the list opens its dialog (equip, 강화, 인챈트); it stays framed in red when the dialog closes
      picked = Number(b.dataset.gear);
      render();
      const again = root().querySelector<HTMLElement>(`[data-gear="${picked}"]`) ?? b;
      return openGearFor(hero, picked, again, render);
    }
    switch (b.dataset.act) {
      case 'close':
        // back one step, as Escape: the sheet first, then the screen
        return sheet ? setSheet(null) : closeHeroScreen();
      case 'prev':
        return step(-1);
      case 'next':
        return step(1);
      case 'sheet-close':
        return setSheet(null);
      case 'levelup':
        if (levelUp(hero)) showBank();
        return render();
    }
  });
}

/** for the tests: which hero, which sheet */
export const heroScreenState = () => ({ hero, sheet, picked, slotFilter });
