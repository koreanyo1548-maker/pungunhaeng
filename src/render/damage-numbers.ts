// 데미지 숫자 (2026-12-13 사용자: "데미지 표기 연출도 넣어보자. 모든 모드에서"): the damage a hit does, over what it
// hit, in every mode (the stage, 요격전 and 균열 through entities/enemies.ts hitEnemy, 조준전 through systems/aim.ts).
// Drawing only: the rules tell the number (present.damage), effect randomness only. The hits on one enemy that come
// close together are one number (the basic attack hits 8 times a second, a 필살기 many enemies at once), and the
// screen keeps at most `MAX` of them. A critical hit is its own colour and size (the word "치명" is not shown with it:
// the same thing twice). 안 A/B/C are the 시안 (`#dmg=A` in the address picks one); `CHOSEN` is the game's.
import { ctx, reduced } from '../core/dom';
import { clamp, fmt, fxRnd } from '../core/math';
import { FX } from './fx-state';

export interface DamageStyle {
  name: string;
  /** px, a critical hit's */
  size: number;
  critSize: number;
  color: string;
  critColor: string;
  /** seconds it shows once it moves on */
  life: number;
  /** px/s up at first, how fast that falls off (px/s²), px/s sideways at most (either way) */
  up: number;
  gravity: number;
  drift: number;
  /** how large its first frame is, and how soon it settles (s); again on each hit it takes */
  pop: number;
  popTime: number;
  /** hits on one enemy within this many seconds add to its number */
  merge: number;
  /** a number that stays over its enemy while the hits keep coming (it moves on `merge` s after the last) */
  hold: boolean;
  /** px larger for each doubling of the number over the first hit (up to `growMax`) */
  grow: number;
  growMax: number;
}

export const DAMAGE_STYLES: Record<'A' | 'B' | 'C', DamageStyle> = {
  /** 잔잔: small, rises straight and fades */
  A: {
    name: '잔잔',
    size: 13,
    critSize: 17,
    color: '#ffffff',
    critColor: '#ffd25e',
    life: 0.55,
    up: 52,
    gravity: 0,
    drift: 0,
    pop: 1.3,
    popTime: 0.08,
    merge: 0.1,
    hold: false,
    grow: 0,
    growMax: 0,
  },
  /** 튐: large on its first frame, hops up and a little aside, falls back as it fades; a critical hit large and red */
  B: {
    name: '튐',
    size: 17,
    critSize: 25,
    color: '#fff4dc',
    critColor: '#ff4f74',
    life: 0.7,
    up: 150,
    gravity: 330,
    drift: 45,
    pop: 1.9,
    popTime: 0.09,
    merge: 0.12,
    hold: false,
    grow: 0,
    growMax: 0,
  },
  /** 누적: one number over each enemy that adds up while the hits keep coming, larger as it grows, then rises away */
  C: {
    name: '누적',
    size: 15,
    critSize: 19,
    color: '#ffffff',
    critColor: '#ff6a8a',
    life: 0.5,
    up: 60,
    gravity: 0,
    drift: 0,
    pop: 1.45,
    popTime: 0.08,
    merge: 0.4,
    hold: true,
    grow: 2.5,
    growMax: 9,
  },
};
/** the game's 안 (until the user picks) */
export const CHOSEN: keyof typeof DAMAGE_STYLES = 'B';
const MAX = 40;

const asked = /[#&]dmg=([ABC])/.exec(location.hash)?.[1] as keyof typeof DAMAGE_STYLES | undefined;
const style = () => DAMAGE_STYLES[asked ?? CHOSEN];

export interface DamageNumber {
  /** what it was dealt to (hits on it add up) */
  key: object;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  first: number;
  crit: boolean;
  /** seconds since its last hit, and of its life left once it moves on */
  since: number;
  life: number;
  /** 조준전: on the screen (not the stage's field, which is projected) */
  screen: boolean;
}

/** a hit's number (x, y over what was hit) */
export function addDamage(key: object, x: number, y: number, amount: number, crit: boolean, screen: boolean) {
  if (!(amount > 0)) return;
  const s = style(),
    list = FX.damage;
  for (let i = list.length - 1; i >= 0; i--) {
    const n = list[i];
    if (n.key !== key || n.since >= s.merge) continue;
    n.value += amount;
    n.crit ||= crit;
    n.since = 0;
    if (s.hold) {
      n.x = x;
      n.y = y;
    }
    return;
  }
  const side = reduced ? 0 : fxRnd(-1, 1);
  list.push({
    key,
    x: x + side * 10,
    y,
    vx: side * s.drift,
    vy: reduced ? -s.up * 0.5 : -s.up,
    value: amount,
    first: amount,
    crit,
    since: 0,
    life: s.life,
    screen,
  });
  if (list.length > MAX) list.splice(0, list.length - MAX);
}

export function updateDamage(dt: number) {
  const s = style();
  for (const n of FX.damage) {
    n.since += dt;
    // (a held number waits over its enemy until the hits stop)
    if (s.hold && n.since < s.merge) continue;
    n.life -= dt;
    n.x += n.vx * dt;
    n.y += n.vy * dt;
    n.vy += s.gravity * dt;
  }
  FX.damage = FX.damage.filter(n => n.life > 0);
}

const text = (v: number) => fmt(Math.max(1, Math.round(v)));

/** the numbers on the screen (`screen`: 조준전's) or on the field, moved to where `at` puts them */
export function drawDamage(screen: boolean, at?: (x: number, y: number) => { x: number; y: number }) {
  const s = style();
  for (const n of FX.damage) {
    if (n.screen !== screen) continue;
    const p = at ? at(n.x, n.y) : n,
      grown = s.grow ? Math.min(s.growMax, s.grow * Math.log2(Math.max(1, n.value / n.first))) : 0,
      size = (n.crit ? s.critSize : s.size) + grown,
      pop = reduced ? 1 : 1 + (s.pop - 1) * (1 - clamp(n.since / s.popTime, 0, 1)) ** 2,
      t = text(n.value);
    ctx.save();
    ctx.globalAlpha = clamp(n.life / 0.22, 0, 1);
    ctx.translate(p.x, p.y);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.font = `900 ${size}px Arial`;
    ctx.lineWidth = Math.max(3, size * 0.22);
    ctx.strokeStyle = n.crit ? '#3a0412' : '#14081c';
    ctx.strokeText(t, 0, 0);
    ctx.fillStyle = n.crit ? s.critColor : s.color;
    ctx.fillText(t, 0, 0);
    ctx.restore();
  }
}
