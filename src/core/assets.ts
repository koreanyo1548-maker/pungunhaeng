import type { Pic } from './image';
import { loadPickupArt, pickupPicture } from './pickup-art';
import rosterIcon from '../assets/images/ui/roster.webp';
import shopIcon from '../assets/images/ui/shop.webp';
import { loadBattleItemArt } from './battle-item-art';
import { loadEliteEnemyArt } from './elite-enemy-art';
import { loadSkyArt } from './sky-art';
import { loadGalleryArt } from './gallery-art';
import { loadCrystalArt } from './crystal-art';
import { loadSlimeBattleArt, slimeFrames } from './slime-battle-art';
import { loadGearArt } from '../render/gear-art';
import { showLobby } from '../ui/lobby';
import imageDimensions from '../assets/image-dimensions.json';
import { atlasCell, makeWhite, loadImage, cropProp, cropArt } from './image';
export { atlasCell, makeWhite, loadImage, cropProp, cropArt } from './image';
import { loadAmbientArt } from './ambient-art';
import { loadSkillArt } from '../assets/skill-art';
import { IMG } from '../assets/manifest';
import { MORNA_TYPE } from '../data/stages';
import mornaUrl from '../assets/images/bosses/morna.webp';
import { G } from './context';
import { $ } from './dom';
import { RANKS } from '../data/enemies';
import { HEROES } from '../data/heroes';
import { PLAYABLE_HEROES } from '../data/roster';
import type { Cell } from '../data/roster';
import { showBank, showBest } from '../ui/hud';

export const PORTRAIT_PROPS = { props: IMG['props'] };
export const propArt: Pic[] = [],
  rockHitArt: Pic[] = [];

export async function loadPortraitProps() {
  const [props] = await Promise.all(Object.values(PORTRAIT_PROPS).map(loadImage));
  const rects = [
    [130, 135, 305, 275],
    [635, 120, 300, 295],
    [1220, 120, 85, 270],
  ];
  rects.forEach(r => propArt.push(cropProp(props, r, imageDimensions['props.webp'].source)));
  for (let i = 0; i < 2; i++) {
    const c = document.createElement('canvas');
    c.width = propArt[i].width;
    c.height = propArt[i].height;
    const x = c.getContext('2d');
    x.drawImage(propArt[i], 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#fff3d5';
    x.fillRect(0, 0, c.width, c.height);
    rockHitArt.push(c);
  }
}
export const COMBAT_ART = { projectile: IMG['projectile'], impact: IMG['impact'], utility: IMG['utility'] };
export const projectileArt: Pic[] = [];
export const combatProjectileArt: Pic[] = [];
export async function loadCombatArt() {
  const [bolts, hits, utility, dedicated] = await Promise.all(
    [...Object.values(COMBAT_ART), IMG['combat-projectiles']].map(loadImage),
  );
  for (let i = 0; i < 8; i++)
    combatProjectileArt.push(
      atlasCell(dedicated, 4, 2, i % 4, Math.floor(i / 4), imageDimensions['combat-projectiles.webp'].source),
    );
  for (let i = 0; i < 8; i++) projectileArt.push(cropArt(bolts, 4, 2, i % 4, Math.floor(i / 4)));
  G.fxFrames = [0, 1, 2, 3].map(row => [0, 1, 2, 3].map(col => cropArt(hits, 4, 4, col, row)));
  for (let i = 0; i < 8; i++) {
    const frame = cropArt(utility, 4, 2, i % 4, Math.floor(i / 4));
    G.fxFrames.push([frame, frame, frame, frame]);
  }
}
export const NEW_ART = {
  icon: IMG['skill-icons'],
};
/**
 * Grid (columns, rows) of each sheet shared by several characters. A sheet not listed here holds one character:
 * a single picture, or one row of four frames (see data/roster.ts, Cell).
 */
export const SHEET_GRIDS: Record<string, [number, number]> = {
  'hero-run': [4, 3],
  'hero-fly': [4, 3],
  portraits: [3, 2],
  'npc-portraits': [3, 2],
  'heroines/portraits': [3, 2],
  'heroines/run-a': [4, 3],
  'heroines/run-b': [4, 3],
  'heroines/cast-a': [4, 3],
  'heroines/cast-b': [4, 3],
};
const gridOf = (sheet: string, frames: boolean) => SHEET_GRIDS[sheet] ?? (frames ? [4, 1] : [1, 1]);
function cut(sheets: Map<string, HTMLImageElement>, cell: Cell, frames: boolean, col = cell.col ?? 0) {
  const [cols, rows] = gridOf(cell.sheet, frames);
  return cropArt(sheets.get(cell.sheet), cols, rows, col, cell.row ?? 0);
}
/** Only selectable heroes need runtime pictures; archived roster data stays available to saves. */
async function loadCharacterArt() {
  const cells: Cell[] = PLAYABLE_HEROES.flatMap(id => {
    const art = HEROES[id].art;
    return [
      art.frames,
      art.portrait,
      ...(art.cutin ? [art.cutin] : []),
      ...(art.victory ? [art.victory] : []),
      ...(art.shot ? [art.shot] : []),
    ];
  });
  const sheets = new Map<string, HTMLImageElement>();
  await Promise.all(
    [...new Set(cells.map(c => c.sheet))].map(async sheet => {
      if (!IMG[sheet]) throw new Error('missing character sheet: ' + sheet);
      sheets.set(sheet, await loadImage(IMG[sheet]));
    }),
  );
  for (const id of PLAYABLE_HEROES) {
    const art: import('../data/roster').HeroArt = HEROES[id].art;
    heroAnimations[id] = [0, 1, 2, 3].map(col => cut(sheets, art.frames, true, col));
    heroPictures[id] = cut(sheets, art.portrait, false).toDataURL();
    if (art.cutin) heroCutins[id] = cut(sheets, art.cutin, false).toDataURL();
    if (art.victory) heroVictories[id] = cut(sheets, art.victory, false).toDataURL();
    if (art.shot) heroShots[id] = cut(sheets, art.shot, false);
  }
}
export const heroAnimations: Record<string, any> = {},
  heroPictures: Record<string, string> = {},
  /** a hero's own 필살기 cut-in picture and win picture, when it has them (data/roster.ts HeroArt) */
  heroCutins: Record<string, string> = {},
  heroVictories: Record<string, string> = {},
  /** a hover hero's own basic shot picture, when it has one (HeroArt.shot) */
  heroShots: Record<string, HTMLCanvasElement> = {},
  npcPictures: Record<string, string> = {},
  skillPictures: string[] = [];
export const skillIconIndex = {
  janyoung: 2,
  yusu: 1,
  biyeon: 1,
  muyoung: 0,
  hoeseon: 3,
  bungsan: 4,
  pajin: 5,
  cheolgol: 13,
  yeonhwan: 6,
  swaegap: 5,
  chukgi: 8,
  geomu: 10,
  manryu: 8,
  gitan: 9,
  hoegi: 11,
  taeguk: 1,
  hyeolma: 9,
  geumgang: 4,
  mancheon: 6,
  hoechun: 11,
  uihyeop: 7,
  art_dobeop: 6,
  art_cheolgap: 13,
  art_cheonma: 9,
  // 권능 that were entry skills (춤추는 칼날, 홍련화, 그림자 분신, 빛의 창) use the icons nearest them
  eogeom: 10,
  grimja: 0,
  gwanchang: 7,
};
export function skillImage(id: string) {
  return skillPictures[skillIconIndex[id as keyof typeof skillIconIndex] ?? 15] || '';
}
export function artImage(src: string, cls = 'ability-icon') {
  return src ? `<img class="${cls}" src="${src}" alt="" draggable="false">` : '';
}

export async function loadNewArt() {
  const [[icons]] = await Promise.all([Promise.all(Object.values(NEW_ART).map(loadImage)), loadCharacterArt()]);
  for (let i = 0; i < 16; i++) skillPictures.push(cropArt(icons, 4, 4, i % 4, Math.floor(i / 4)).toDataURL());
  $('blast').querySelector('.blast-icon').innerHTML = artImage(skillPictures[9]);
}
async function loadEnemyArt() {
  const [mobs, bosses, skyMotion, simma, morna] = await Promise.all(
    [IMG.mobs, IMG.bosses, IMG['sky-enemies-motion'], IMG.simma, mornaUrl].map(loadImage),
  );
  G.skyEnemyFrames = [0, 1, 2].map(row =>
    [0, 1, 2, 3].map(col => atlasCell(skyMotion, 4, 3, col, row, imageDimensions['sky-enemies-motion.webp'].source)),
  );
  G.skyEnemyWhites = G.skyEnemyFrames.map(frames => frames.map(makeWhite));
  for (let rank = 0; rank < 4; rank++) {
    const type = RANKS[rank].type;
    G.enemyFrames[type] = [
      atlasCell(mobs, 4, 2, rank, 0, imageDimensions['mobs.webp'].source),
      atlasCell(mobs, 4, 2, rank, 1, imageDimensions['mobs.webp'].source),
    ];
  }
  // Boss sheet rows: 0 = the old 고르막 (archived 2026-12-10, replaced by 안식의 모르나; not cut), 1 = 발도르, 2 = 베스페린.
  for (const [row, type] of [
    [1, 6],
    [2, 7],
  ])
    G.enemyFrames[type] = [0, 1, 2].map(pose =>
      atlasCell(bosses, 3, 3, pose, row, imageDimensions['bosses.webp'].source),
    );
  // Dedicated Simma poses: ready, telegraph, attack. Shared by intro, trails and defeat art.
  G.enemyFrames[8] = [0, 1, 2].map(pose => atlasCell(simma, 3, 1, pose, 0, imageDimensions['simma.webp'].source));
  G.enemyFrames[MORNA_TYPE] = [0, 1, 2, 3].map(i => cropArt(morna, 2, 2, i % 2, Math.floor(i / 2)));
  G.sprite = G.enemyFrames.map(frames => frames?.[0]);
  G.enemyWhites = G.enemyFrames.map(frames => frames.map(makeWhite));

  G.whiteSprite = G.enemyWhites.map(frames => frames[0]);
}

export async function load() {
  try {
    // Independent groups start together. Only currently reachable art is decoded.
    await Promise.all([
      loadEnemyArt(),
      loadNewArt(),
      loadSlimeBattleArt(),
      loadEliteEnemyArt(),
      loadSkyArt(),
      loadGalleryArt(),
      loadCombatArt(),
      loadPortraitProps(),
      loadSkillArt(),
      loadAmbientArt(),
      loadGearArt(),
      loadBattleItemArt(),
      loadPickupArt(),
      loadCrystalArt(),
    ]);
    heroAnimations.pungun = slimeFrames;
    G.loaded = true;
    G.mode = 'title';
    $('start').disabled = false;
    $('start').textContent = '출전';
    showBest();
    showBank();
    showLobby();
    // Current lobby menu icons and the combat coin.
    $('hubHeroIcon').src = rosterIcon;
    $('hubShopIcon').src = shopIcon;
    $('bankIcon').src = $('runCoinIcon').src = pickupPicture('coin');
  } catch (err) {
    $('start').textContent = '다시 불러오기';
    $('start').disabled = false;
    $('start').onclick = () => location.reload();
    $('loadError').classList.remove('hidden');
    console.error('Asset loading failed', err);
  }
}
