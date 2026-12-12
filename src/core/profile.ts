// The player's profile: everything kept between runs, in one localStorage entry.
// A run never reads this directly. It takes a snapshot (metaSnapshot) when it starts, so a run is reproducible
// from its seed and its snapshot.
import { HERO_IDS, NPC_IDS, PIECES_MAX, STARTERS, emptyMeta, levelCap, pieceLevel, playable } from '../data/meta';
import { BREAKS, BREAK_MAX, STAGE_STARS, expToNext } from '../data/growth';
import type { StoneKind } from '../data/growth';
import { STAGE_COUNT } from '../data/stages';
import { GEAR_ITEMS, GRADE_MAX, PLUS_MAX, SLOTS, enchantPool, enchantValue, gearFactors } from '../data/gear';
import type { Gear, GearItemId, Slot } from '../data/gear';
import type { FactorId } from '../data/factors';
import { SHOP_SLOTS, readOffer } from '../data/shop';
import { MODE_IDS } from '../data/modes';
import type { ModeId } from '../data/modes';
import type { ShopOffer } from '../data/shop';
import type { HeroId, Meta, NpcId } from '../data/meta';

// Debug only (#debug&roster): every hero is unlocked (one piece each) and every stage is open, the way the game was
// before they had to be earned. The regression tests use it so that their runs stay comparable across versions.
const ROSTER = typeof location !== 'undefined' && /debug/.test(location.hash) && /[#&]roster\b/.test(location.hash);

// v3 (장비, docs/equipment-plan.md) starts over: v2 and older saves are not carried over.
const KEY = 'pungun-profile-v3';

export type Profile = {
  v: 3;
  /** 골드 kept between runs, spent in the 상점, on 한계 돌파 and on gear */
  coins: number;
  /** the best score of the stage mode, and of 요격전 (data/modes.ts) */
  best: number;
  raidBest: number;
  /** 조준전's best score, and whether its 조준 보조 is on (data/modes.ts AIM) */
  aimBest: number;
  aimAssist: boolean;
  /** 균열's best: the waves got through, RIFT.waves + 1 once its boss is beaten */
  riftBest: number;
  /** the mode the lobby shows (the last one picked) */
  mode: ModeId;
  /** hero pieces: 1 unlocks the hero, more raise its 성급 */
  heroes: Record<HeroId, number>;
  /** each hero's level: 1 to its cap (10 × 성급 + 5 × 한계 돌파), raised by experience (gainExp) */
  levels: Record<HeroId, number>;
  /** experience toward each hero's next level (kept while at the cap, used once a 돌파 raises it) */
  exp: Record<HeroId, number>;
  /** each hero's 한계 돌파 done, 0 to BREAK_MAX (docs/hero-growth.md) */
  breaks: Record<HeroId, number>;
  /** 돌파석 held (2026-12-09: from 요격전's boss and the 상점; the stages' bosses no longer give them) */
  stones: Record<StoneKind, number>;
  /** each stage's stars as bits (data/growth.ts STAGE_STARS: 1 클리어, 2 보스전 무피격, 4 기준 점수) */
  stageStars: number[];
  /** 선택 조각권: a piece of the hero the player picks (the hero screen's 성급 sheet). 2026-12-09: no longer given
   *  (they came from star rewards); ones already held can still be used. */
  tickets: number;
  /** 호감도 of each 인연 (it set the 인연's level, 1·3·6·10·15). 2026-11: kept in the save but nothing raises or reads it
   *  while 인연 are not used (공명 replaced them in play; addBond and metaSnapshot's `cards` are disconnected). */
  bonds: Record<NpcId, number>;
  /** stages opened, 1 to 6: beating a stage's boss opens the next */
  stages: number;
  /** the last run's hero, filled in on the hero screen; empty before the first run (one hero since 2026-11; an older
   *  save's party keeps its first, the old 선봉) */
  formation: HeroId[];
  /** 장비 held (docs/equipment-plan.md) */
  gear: Gear[];
  /** each hero's equipped gear: a uid per slot */
  equipped: Record<HeroId, Partial<Record<Slot, number>>>;
  /** the uid the next piece of gear gets */
  nextUid: number;
  /** the 상점 (data/shop.ts, systems/shop.ts): its six offers (none before it is first opened) and when the next free
   *  새로고침 comes (ms since 1970; 0 = now) */
  shop: { offers: ShopOffer[]; freeAt: number };
};

const fresh = (): Profile => ({
  v: 3,
  coins: 0,
  best: 0,
  raidBest: 0,
  aimBest: 0,
  aimAssist: true,
  riftBest: 0,
  mode: 'stage',
  heroes: Object.fromEntries(HERO_IDS.map(id => [id, ROSTER || STARTERS.includes(id) ? 1 : 0])) as Profile['heroes'],
  levels: Object.fromEntries(HERO_IDS.map(id => [id, 1])) as Profile['levels'],
  exp: Object.fromEntries(HERO_IDS.map(id => [id, 0])) as Profile['exp'],
  breaks: Object.fromEntries(HERO_IDS.map(id => [id, 0])) as Profile['breaks'],
  stones: { low: 0, high: 0 },
  stageStars: Array.from({ length: STAGE_COUNT }, () => 0),
  tickets: 0,
  bonds: Object.fromEntries(NPC_IDS.map(id => [id, 0])) as Profile['bonds'],
  stages: ROSTER ? STAGE_COUNT : 1,
  formation: [],
  gear: [],
  equipped: Object.fromEntries(HERO_IDS.map(id => [id, {}])) as Profile['equipped'],
  nextUid: 1,
  shop: { offers: [], freeAt: 0 },
});

const whole = (n: unknown, max = Number.MAX_SAFE_INTEGER) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0;

/** Hero ids that were renamed, old → new (2026-12-12 사용자: 벨라나's slot is 베나티아, 모르나's 로잘리아, "변수명도
 *  바꿔줘"): a save with the old id keeps its pieces, level, experience, 돌파, gear, lobby hero and 상점 offer. */
const RENAMED_HEROES: Record<string, HeroId> = { hongryeon: 'venatia', morna: 'rosalia' };
const renamedHero = (id: unknown) =>
  typeof id === 'string' && Object.hasOwn(RENAMED_HEROES, id) ? RENAMED_HEROES[id] : id;
function renameHeroes(raw: any) {
  const keyed = (o: any) =>
    o && typeof o === 'object'
      ? Object.fromEntries(
          Object.entries(o)
            // (the new id wins when a save somehow holds both)
            .filter(([id]) => !(Object.hasOwn(RENAMED_HEROES, id) && RENAMED_HEROES[id] in o))
            .map(([id, v]) => [renamedHero(id), v]),
        )
      : o;
  return {
    ...raw,
    heroes: keyed(raw.heroes),
    levels: keyed(raw.levels),
    exp: keyed(raw.exp),
    breaks: keyed(raw.breaks),
    equipped: keyed(raw.equipped),
    formation: Array.isArray(raw.formation) ? raw.formation.map(renamedHero) : raw.formation,
    shop: raw.shop?.offers
      ? {
          ...raw.shop,
          offers: Array.isArray(raw.shop.offers)
            ? raw.shop.offers.map((o: any) => (o?.kind === 'hero' ? { ...o, hero: renamedHero(o.hero) } : o))
            : raw.shop.offers,
        }
      : raw.shop,
  };
}

/** Builds a valid profile from anything: missing or damaged fields fall back to their defaults. */
export function sanitize(raw: any): Profile {
  const p = fresh();
  if (!raw || typeof raw !== 'object') return p;
  raw = renameHeroes(raw);
  p.coins = whole(raw.coins);
  p.best = whole(raw.best);
  p.raidBest = whole(raw.raidBest);
  p.aimBest = whole(raw.aimBest);
  if (typeof raw.aimAssist === 'boolean') p.aimAssist = raw.aimAssist;
  p.riftBest = whole(raw.riftBest);
  if (MODE_IDS.includes(raw.mode)) p.mode = raw.mode;
  // the starters (and, in debug, everyone) always keep at least their first piece
  for (const id of HERO_IDS) p.heroes[id] = Math.max(p.heroes[id], whole(raw.heroes?.[id], PIECES_MAX));
  // a level stays within what the hero's 성급 and 돌파 allow; 인연 card pieces of older saves are not carried over.
  // (2026-12-08: saves from before experience keep their levels and start with no experience)
  for (const id of HERO_IDS) {
    p.breaks[id] = whole(raw.breaks?.[id], BREAK_MAX);
    p.levels[id] = Math.max(1, whole(raw.levels?.[id], levelCap(pieceLevel(p.heroes[id]), p.breaks[id])));
    p.exp[id] = whole(raw.exp?.[id]);
  }
  p.stones = { low: whole(raw.stones?.low), high: whole(raw.stones?.high) };
  p.stageStars = p.stageStars.map((_, i) => whole(raw.stageStars?.[i], (1 << STAGE_STARS.length) - 1));
  p.tickets = whole(raw.tickets);
  for (const id of NPC_IDS) p.bonds[id] = whole(raw.bonds?.[id]);
  p.stages = Math.max(p.stages, whole(raw.stages, STAGE_COUNT));
  // a hero in play the player has, or none
  const party = Array.isArray(raw.formation) ? raw.formation.filter(playable) : [];
  if (party.length && p.heroes[party[0] as HeroId] > 0) p.formation = [party[0]];
  // gear: known items within their 등급 and 강화, each uid once
  const uids = new Set<number>();
  for (const g of Array.isArray(raw.gear) ? raw.gear : []) {
    const uid = whole(g?.uid);
    if (!uid || uids.has(uid) || !(g?.item in GEAR_ITEMS)) continue;
    const item = g.item as GearItemId,
      gear: Gear = { uid, item, grade: Math.max(1, whole(g.grade, GRADE_MAX)), plus: whole(g.plus, PLUS_MAX) };
    const f = g.enchant?.factor as FactorId;
    if (f && enchantPool(GEAR_ITEMS[item].slot).includes(f)) gear.enchant = { factor: f, value: enchantValue(f) };
    uids.add(uid);
    p.gear.push(gear);
  }
  p.nextUid = Math.max(whole(raw.nextUid), ...p.gear.map(g => g.uid + 1), 1);
  // equipped: a held piece in its own slot, worn by one hero only
  const worn = new Set<number>();
  for (const id of HERO_IDS)
    for (const slot of SLOTS) {
      const uid = whole(raw.equipped?.[id]?.[slot]),
        g = p.gear.find(x => x.uid === uid);
      if (!g || worn.has(uid) || GEAR_ITEMS[g.item].slot !== slot) continue;
      worn.add(uid);
      p.equipped[id][slot] = uid;
    }
  // the 상점: six offers that fit their slots, or none (it rolls new ones when opened)
  const offers: (ShopOffer | null)[] = Array.isArray(raw.shop?.offers) ? raw.shop.offers.map(readOffer) : [];
  if (offers.length === SHOP_SLOTS.length && offers.every(o => o)) p.shop.offers = offers as ShopOffer[];
  p.shop.freeAt = whole(raw.shop?.freeAt);
  return p;
}

function read(): Profile {
  try {
    const text = localStorage.getItem(KEY);
    return text ? sanitize(JSON.parse(text)) : fresh();
  } catch {
    return fresh();
  }
}

export const profile: Profile = read();

export function saveProfile() {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // private mode or a full disk: the game still runs, the profile just lives for this session
  }
}

/** Replaces the whole profile (import, tests). */
export function loadProfile(raw: unknown) {
  Object.assign(profile, sanitize(raw));
  saveProfile();
}

export const heroOwned = (id: HeroId) => profile.heroes[id] > 0;
/** a hero's 성급, 1 to 5 (0: not unlocked) */
export const heroStars = (id: HeroId) => pieceLevel(profile.heroes[id]);
/** an 인연's level from 호감도, 0 to 5 */
export const bondOf = (id: NpcId) => pieceLevel(profile.bonds[id]);
/** a hero's level, and the highest its 성급 and 한계 돌파 allow */
export const heroLevelOf = (id: HeroId) => profile.levels[id];
export const heroLevelCap = (id: HeroId) => levelCap(heroStars(id), profile.breaks[id]);

// ---- 영웅 성장 (2026-12-08, docs/hero-growth.md): experience, 한계 돌파, 스테이지 별

/** Spends a hero's experience on levels up to its cap; what is left waits for the next 돌파. */
function levelFromExp(id: HeroId) {
  while (profile.levels[id] < heroLevelCap(id) && profile.exp[id] >= expToNext(profile.levels[id])) {
    profile.exp[id] -= expToNext(profile.levels[id]);
    profile.levels[id]++;
  }
}
/** Gives a hero experience (a run's 점수, data/growth.ts runExp). Returns the levels before and after. */
export function gainExp(id: HeroId, amount: number) {
  const from = profile.levels[id];
  if (heroOwned(id)) {
    profile.exp[id] += Math.max(0, Math.round(amount));
    levelFromExp(id);
  }
  return { from, to: profile.levels[id] };
}
/** the hero's next 한계 돌파 (its stone, stones and 골드), or null when all are done */
export const nextBreak = (id: HeroId) => (heroOwned(id) ? (BREAKS[profile.breaks[id]] ?? null) : null);
/** why the next 돌파 cannot be done now, or null when it can */
export function breakBlock(id: HeroId): string | null {
  const b = nextBreak(id);
  if (!b) return '모든 한계 돌파 완료';
  if (profile.levels[id] < heroLevelCap(id)) return `Lv ${heroLevelCap(id)}에 닿으면 돌파할 수 있어요`;
  if (profile.stones[b.stone] < b.stones) return '돌파석이 모자라요';
  if (profile.coins < b.gold) return '골드가 모자라요';
  return null;
}
/** Does the hero's next 한계 돌파 (its cap rises by 5 and waiting experience is spent). False when it cannot. */
export function limitBreak(id: HeroId): boolean {
  const b = nextBreak(id);
  if (!b || breakBlock(id)) return false;
  profile.stones[b.stone] -= b.stones;
  profile.coins -= b.gold;
  profile.breaks[id]++;
  levelFromExp(id);
  saveProfile();
  return true;
}
/** a stage's three stars (true where earned) */
export const stageStarsOf = (stage: number) => STAGE_STARS.map((_, i) => !!(profile.stageStars[stage - 1] & (1 << i)));
/** stars earned over every stage */
export const totalStars = () => profile.stageStars.reduce((n, bits) => n + popCount(bits), 0);
const popCount = (bits: number) => STAGE_STARS.filter((_, i) => bits & (1 << i)).length;
/** Marks the stars a run earned on a stage. Returns the stars new this time (indexes). (2026-12-09: stars no longer
 *  give hero pieces or 조각권.) */
export function earnStars(stage: number, earned: boolean[]) {
  const before = profile.stageStars[stage - 1],
    bits = earned.reduce((b, on, i) => (on ? b | (1 << i) : b), before);
  profile.stageStars[stage - 1] = bits;
  return STAGE_STARS.map((_, i) => i).filter(i => bits & (1 << i) && !(before & (1 << i)));
}
/** Uses a 선택 조각권 on a hero: one piece. False when there is none or the hero is at its last 성급. */
export function useTicket(id: HeroId): boolean {
  if (profile.tickets <= 0 || profile.heroes[id] >= PIECES_MAX || !playable(id)) return false;
  profile.tickets--;
  profile.heroes[id]++;
  saveProfile();
  return true;
}
/** Following an 인연's 의뢰 raised their 호감도 at once (saved). 2026-11: nothing calls it while 인연 are not used
 *  (공명 replaced the 의뢰); kept for the 인연 rework. */
export function addBond(id: NpcId) {
  profile.bonds[id]++;
  saveProfile();
}
/** Opens the stage after `stage` (its boss was beaten). True when that stage was not open before. */
export function openNextStage(stage: number): boolean {
  const next = Math.min(STAGE_COUNT, stage + 1);
  if (next <= profile.stages) return false;
  profile.stages = next;
  return true;
}

export function metaSnapshot(): Meta {
  const m = emptyMeta();
  for (const id of HERO_IDS) m.heroes[id] = Math.max(0, heroStars(id) - 1);
  for (const id of HERO_IDS) m.levels[id] = profile.levels[id];
  // 인연 levels: still copied, but nothing in a run reads them since 공명 (2026-11; they raised 인연 skills)
  for (const id of NPC_IDS) m.cards[id] = bondOf(id);
  for (const id of HERO_IDS) m.gear[id] = equippedGear(id).flatMap(gearFactors);
  return m;
}

// ---- 장비 (docs/equipment-plan.md, 3장)
export const gearOf = (uid: number | undefined) => profile.gear.find(g => g.uid === uid);
/** what a hero wears, slot by slot */
export const equippedGear = (id: HeroId): Gear[] =>
  SLOTS.map(slot => gearOf(profile.equipped[id]?.[slot])).filter((g): g is Gear => !!g);
/** the hero wearing a piece, if any */
export const wearer = (uid: number): HeroId | undefined =>
  HERO_IDS.find(id => SLOTS.some(slot => profile.equipped[id]?.[slot] === uid));
/** Adds a new piece of gear (saved). */
export function addGear(item: GearItemId, grade: number): Gear {
  const g: Gear = { uid: profile.nextUid++, item, grade, plus: 0 };
  profile.gear.push(g);
  saveProfile();
  return g;
}
/** Puts a piece on a hero (taking it off whoever wore it), or empties the slot with null. */
export function equip(id: HeroId, slot: Slot, uid: number | null) {
  if (uid !== null) {
    const g = gearOf(uid);
    if (!g || GEAR_ITEMS[g.item].slot !== slot) return;
    const other = wearer(uid);
    if (other) delete profile.equipped[other][slot];
    profile.equipped[id][slot] = uid;
  } else delete profile.equipped[id][slot];
  saveProfile();
}
/** Removes a piece (used up as a material): it comes off whoever wore it. */
export function removeGear(uid: number) {
  const other = wearer(uid);
  if (other) for (const slot of SLOTS) if (profile.equipped[other][slot] === uid) delete profile.equipped[other][slot];
  profile.gear = profile.gear.filter(g => g.uid !== uid);
}

/**
 * Save code: the profile as text, to carry it to another copy of the game (a single HTML file opened from a
 * different place does not share storage). The prefix lets an import reject unrelated text.
 */
const CODE = 'PUNGUN3:';
export function exportCode(): string {
  return CODE + btoa(unescape(encodeURIComponent(JSON.stringify(profile))));
}
export function importCode(text: string): boolean {
  try {
    const t = text.trim();
    if (!t.startsWith(CODE)) return false;
    loadProfile(JSON.parse(decodeURIComponent(escape(atob(t.slice(CODE.length))))));
    return true;
  } catch {
    return false;
  }
}
