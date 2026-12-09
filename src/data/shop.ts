// 상점 (2026-12-09, docs/shop.md; 사용자: "뽑기를 빼고 상점을 만들고 상점은 6개의 슬롯이 있고 2개는 영웅조각, 2개는 장비,
// 2개는 돌파석이 되게 하고 새로고침은 1시간에 한번 무료, 추가는 골드 소모로 하게 하자"). Six offers bought with banked
// 골드, each once until the shop is refreshed. All numbers are first values, set by the user's play.
import type { StoneKind } from './growth';
import { GEAR_ITEMS, GRADE_MAX } from './gear';
import type { GearItemId } from './gear';
import { playable } from './roster';
import type { HeroId } from './roster';

/** what each of the six slots sells, in order */
export const SHOP_SLOTS = ['hero', 'hero', 'gear', 'gear', 'stone', 'stone'] as const;
export type ShopSlot = (typeof SHOP_SLOTS)[number];

/** one free 새로고침 an hour: after it is used, the next free one comes this many ms later */
export const SHOP_FREE_EVERY = 60 * 60 * 1000;
/** 골드 for a 새로고침 while the free one is not back yet */
export const SHOP_REFRESH_COST = 100;

/** a hero slot: pieces of one hero (shown, so the player picks whom to raise; 뽑기 gave 1 random piece for 100) */
export const HERO_OFFER = { pieces: 1, price: 150 };
/** a gear slot: one piece, its 등급 rolled by the shop's odds (data/gear.ts BOX_ODDS.shop); the price by 등급 */
export const GEAR_PRICES = [200, 600, 1500];
/** the two stone slots: 하급 then 상급 (한계 돌파 needs 하급 3 · 5, then 상급 3 · 5; data/growth.ts BREAKS) */
export const STONE_OFFERS: { stone: StoneKind; n: number; price: number }[] = [
  { stone: 'low', n: 3, price: 300 },
  { stone: 'high', n: 2, price: 800 },
];

/** one slot's offer as kept in the save; `sold` once bought. A hero slot is `empty` when every hero in play is at
 *  their last 성급. Prices are not kept: they are read from the numbers above (offerPrice), so a change applies. */
export type ShopOffer = { sold: boolean } & (
  | { kind: 'hero'; hero: HeroId; n: number }
  | { kind: 'gear'; item: GearItemId; grade: number }
  | { kind: 'stone'; stone: StoneKind; n: number }
  | { kind: 'empty' }
);

/** 골드 for an offer (0 for an empty slot) */
export function offerPrice(o: ShopOffer) {
  if (o.kind === 'hero') return HERO_OFFER.price * o.n;
  if (o.kind === 'gear') return GEAR_PRICES[o.grade - 1];
  if (o.kind === 'stone') return STONE_OFFERS.find(s => s.stone === o.stone)!.price;
  return 0;
}

/** An offer from a save, if it is a valid one for slot `i` (else null): the shop then rolls new offers. */
export function readOffer(raw: any, i: number): ShopOffer | null {
  const slot = SHOP_SLOTS[i],
    sold = raw?.sold === true;
  if (!raw || typeof raw !== 'object') return null;
  if (slot === 'hero' && raw.kind === 'empty') return { kind: 'empty', sold: true };
  if (slot === 'hero' && raw.kind === 'hero' && playable(raw.hero))
    return { kind: 'hero', hero: raw.hero, n: HERO_OFFER.pieces, sold };
  if (slot === 'gear' && raw.kind === 'gear' && raw.item in GEAR_ITEMS && Number.isInteger(raw.grade))
    if (raw.grade >= 1 && raw.grade <= GRADE_MAX) return { kind: 'gear', item: raw.item, grade: raw.grade, sold };
  const stone = STONE_OFFERS[i - SHOP_SLOTS.indexOf('stone')];
  if (slot === 'stone' && raw.kind === 'stone' && stone && raw.stone === stone.stone)
    return { kind: 'stone', stone: stone.stone, n: stone.n, sold };
  return null;
}
