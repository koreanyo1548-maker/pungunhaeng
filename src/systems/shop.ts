// 상점 between runs (2026-12-09, docs/shop.md, data/shop.ts): six offers bought with banked 골드, each once until a
// 새로고침. Rolls use Math.random, never the seeded run streams (core/rng.ts), so nothing here can change a run.
// Time is the wall clock (Date.now), passed in so tests can set it.
import { addGear, profile, saveProfile } from '../core/profile';
import { GEAR_ITEM_IDS } from '../data/gear';
import { rollGrade } from './gear';
import { PIECES_MAX, PLAYABLE_HEROES, pieceLevel } from '../data/meta';
import type { HeroId } from '../data/meta';
import { HERO_OFFER, SHOP_FREE_EVERY, SHOP_REFRESH_COST, SHOP_SLOTS, STONE_OFFERS, offerPrice } from '../data/shop';
import type { ShopOffer } from '../data/shop';
import type { Gear } from '../data/gear';

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
/** heroes in play not at their last 성급 (a piece of one not yet joined makes them join) */
const openHeroes = () => PLAYABLE_HEROES.filter(id => profile.heroes[id] < PIECES_MAX);

/** Six new offers: two different heroes when there are two to offer, two pieces of gear, 하급 and 상급 돌파석. */
function roll(): ShopOffer[] {
  const heroes = [...openHeroes()];
  let stone = 0;
  return SHOP_SLOTS.map((slot): ShopOffer => {
    if (slot === 'hero') {
      if (!heroes.length) return { kind: 'empty', sold: true };
      const hero = pick(heroes);
      if (heroes.length > 1) heroes.splice(heroes.indexOf(hero), 1);
      return { kind: 'hero', hero, n: HERO_OFFER.pieces, sold: false };
    }
    if (slot === 'gear') return { kind: 'gear', item: pick(GEAR_ITEM_IDS), grade: rollGrade('shop'), sold: false };
    const s = STONE_OFFERS[stone++];
    return { kind: 'stone', stone: s.stone, n: s.n, sold: false };
  });
}

/** The shop's offers, rolled the first time it is opened. */
export function shopOffers(): ShopOffer[] {
  if (profile.shop.offers.length !== SHOP_SLOTS.length) {
    profile.shop.offers = roll();
    saveProfile();
  }
  return profile.shop.offers;
}
/** ms until the free 새로고침 is back (0: it is free now) */
export const freeIn = (now = Date.now()) => Math.max(0, profile.shop.freeAt - now);

/** 새로고침: free once an hour, else SHOP_REFRESH_COST 골드. Returns how it was paid, or null when it cannot. */
export function refreshShop(now = Date.now()): 'free' | 'gold' | null {
  let paid: 'free' | 'gold';
  if (!freeIn(now)) {
    profile.shop.freeAt = now + SHOP_FREE_EVERY;
    paid = 'free';
  } else if (profile.coins >= SHOP_REFRESH_COST) {
    profile.coins -= SHOP_REFRESH_COST;
    paid = 'gold';
  } else return null;
  profile.shop.offers = roll();
  saveProfile();
  return paid;
}

/** what a purchase gave, for the screen */
export type Bought =
  | { kind: 'hero'; hero: HeroId; pieces: number; from: number; to: number }
  | { kind: 'gear'; gear: Gear }
  | { kind: 'stone'; stone: ShopOffer & { kind: 'stone' } };

/** Why slot i cannot be bought now, or null when it can. */
export function buyBlock(i: number): string | null {
  const o = shopOffers()[i];
  if (!o || o.kind === 'empty') return '품절';
  if (o.sold) return '구매 완료';
  if (o.kind === 'hero' && profile.heroes[o.hero] >= PIECES_MAX) return '최대 성급';
  if (profile.coins < offerPrice(o)) return '골드 부족';
  return null;
}
/** Buys slot i: pays, gives it, marks it sold (saved). Null when it cannot. */
export function buy(i: number): Bought | null {
  if (buyBlock(i)) return null;
  const o = shopOffers()[i];
  profile.coins -= offerPrice(o);
  o.sold = true;
  let out: Bought | null = null;
  if (o.kind === 'hero') {
    const from = pieceLevel(profile.heroes[o.hero]);
    profile.heroes[o.hero] = Math.min(PIECES_MAX, profile.heroes[o.hero] + o.n);
    out = { kind: 'hero', hero: o.hero, pieces: profile.heroes[o.hero], from, to: pieceLevel(profile.heroes[o.hero]) };
  } else if (o.kind === 'gear') out = { kind: 'gear', gear: addGear(o.item, o.grade) };
  else if (o.kind === 'stone') {
    profile.stones[o.stone] += o.n;
    out = { kind: 'stone', stone: o };
  }
  saveProfile();
  return out;
}
