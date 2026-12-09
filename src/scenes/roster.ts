// 영웅: who has joined, each hero's 성급 and level. Opened from the title screen.
// Heroes join and rise in 성급 through pieces from the 상점 (systems/shop.ts); each 성급 opens ten levels, raised here
// by experience from the runs' 점수, and 한계 돌파 raises the cap (docs/hero-growth.md). A level raises the attack.
import { heroPictures } from '../core/assets';
import { shotPicture } from '../render/projectiles';
import { $ } from '../core/dom';
import { breakBlock, heroLevelCap, heroOwned, heroStars, limitBreak, nextBreak, profile } from '../core/profile';
import { STONE_NAMES } from '../data/growth';
import { fmt } from '../core/math';
import { showBank } from '../ui/hud';
import { HEROES } from '../data/heroes';
import { BLASTS } from '../data/blasts';
import { PLAYABLE_HEROES, LEVEL_MAX, LEVELS_PER_STAR, PIECE_STEPS, starText } from '../data/meta';
import { TUNE } from '../data/tune';
import type { HeroId } from '../data/meta';
import { openCollection, refreshCollection } from '../ui/collection';
import { gearTab } from './gear-screen';
import { openHeroScreen } from './hero-screen';
import type { Collection, Detail, Tile } from '../ui/collection';

const attackAt = (level: number) => TUNE.attack + level - 1;

/** [pieces held, pieces the next 성급 needs] (the last 성급 counts as full) */
function toNext(id: HeroId): [number, number] {
  const pieces = profile.heroes[id],
    stars = heroStars(id);
  return stars >= LEVEL_MAX ? [1, 1] : [pieces, PIECE_STEPS[stars]];
}

function tile(id: HeroId): Tile {
  const h = HEROES[id];
  if (!heroOwned(id)) return { id, name: h.name, image: heroPictures[id], color: h.color, locked: true };
  // on the portrait: the level in its top-left corner, the name and the 성급 under it (pieces are in the popup)
  return {
    id,
    name: h.name,
    image: heroPictures[id],
    color: h.color,
    badge: `Lv ${profile.levels[id]}`,
    grade: starText(heroStars(id)),
  };
}

/** The 영웅 popup: the portrait, then the level, 성급, 필살기 and trait; tabs 레벨 (the basic shot, attack,
 *  레벨업) and 성급 (pieces, what each 성급 brings). A hero not joined yet shows how to join in the 레벨 tab. */
function detail(id: HeroId): Detail {
  const h = HEROES[id],
    stars = heroStars(id),
    L = Math.max(0, stars - 1),
    caption = h.projectile;
  const level = profile.levels[id],
    cap = heroLevelCap(id);
  const sections = [
    {
      title: stars ? `Lv ${level} · <span class="stars">${starText(stars)}</span>` : '<span class="stars">☆☆☆☆☆</span>',
      body: '',
    },
    { title: `필살기 「${BLASTS[h.blast ?? 'clear'].name}」`, body: BLASTS[h.blast ?? 'clear'].desc },
    ...(h.trait
      ? [
          {
            title: `특성 「${h.trait.name}」`,
            body: h.trait.desc(L) + (h.trait.pending ? ` (${h.trait.pending})` : ''),
          },
        ]
      : []),
  ];
  const track = {
    title: '',
    steps: PIECE_STEPS.map((need, i) => ({
      label: `★${i + 1}`,
      text: `조각 ${need}개 · ${i ? '' : '합류 · '}최대 Lv ${(i + 1) * LEVELS_PER_STAR}${h.trait ? ' · ' + h.trait.desc(i) : ''}`,
      state: (i + 1 < stars ? 'done' : i + 1 === stars ? 'current' : 'next') as 'done' | 'current' | 'next',
    })),
  };
  const [now, goal] = toNext(id);
  const starTab = {
    label: '성급',
    progress: stars
      ? {
          label: '조각',
          text: stars >= LEVEL_MAX ? `${now}개 · 최고 성급` : `${now} / ${goal} · 다음 성급까지 ${goal - now}개`,
          now,
          goal,
        }
      : { label: '조각', text: `0 / 1 · 1개면 합류`, now: 0, goal: 1 },
    track,
  };
  const levelTab = stars
    ? {
        label: '레벨',
        figure: {
          image: shotPicture(id),
          text: `<b>공격력 ${attackAt(level)}</b> · ${h.projectile} 한 번에 1발<br>레벨 ${level} / ${cap}`,
        },
        actions: [levelAction(id)],
      }
    : { label: '레벨' };
  return {
    name: h.name,
    image: heroPictures[id],
    color: h.color,
    caption,
    locked: !stars,
    grade: stars ? '' : '잠김',
    sections,
    tabs: stars ? [levelTab, gearTab(id), starTab] : [levelTab, starTab],
  };
}

/** The 한계 돌파 button (2026-12-08: levels come from experience, docs/hero-growth.md): its price, or why not. */
function levelAction(id: HeroId) {
  const b = nextBreak(id),
    block = breakBlock(id);
  if (!b) return { label: '모든 한계 돌파 완료', disabled: true };
  return {
    label: `한계 돌파 · ${STONE_NAMES[b.stone]} ${b.stones} · ${fmt(b.gold)}`,
    note: block ?? '최대 레벨 +5',
    disabled: !!block,
    onClick: () => {
      if (limitBreak(id)) showBank();
    },
  };
}

const ROSTER: Collection = {
  eyebrow: '',
  title: '캐릭터',
  summary: () => `<b>${PLAYABLE_HEROES.filter(heroOwned).length} / ${PLAYABLE_HEROES.length}</b>`,
  // joined heroes first, the rest in roster order
  tiles: () => [...PLAYABLE_HEROES].sort((a, b) => Number(heroOwned(b)) - Number(heroOwned(a))).map(tile),
  detail: id => detail(id as HeroId),
  portraits: true,
  // 2026-11-30: a hero opens the full 영웅 화면 (scenes/hero-screen.ts); `detail` (the old popup) stays for reference
  open: id => openHeroScreen(id as HeroId),
};

/** The 캐릭터 menu (2026-11-30): straight to the 영웅 화면 on the last run's hero (or the first joined); the arrows
 *  go through the others. The grid (ROSTER) is no longer opened from the menu. */
export const openRoster = () => {
  const last = profile.formation[0];
  openHeroScreen(last && heroOwned(last) ? last : (PLAYABLE_HEROES.find(heroOwned) ?? 'pungun'));
};
/** the grid of heroes (no longer opened from the menu since 2026-11-30; kept for reference) */
export const openRosterGrid = () => openCollection(ROSTER);
$('openRoster').onclick = openRoster;
