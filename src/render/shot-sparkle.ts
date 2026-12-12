// 탄 반짝이 (2026-12-12 사용자: "그림으로 그려진 저 인위적인 파티클을 지우고 ... fx 파티클처럼"): a hover hero's
// basic shot leaves small stars and specks behind it. They stay where they were dropped, spread a little, twinkle
// and go out, so the shot's own picture carries no painted sparkles. Drawing only: it reads the shots, never changes
// them, and its random choices come from fxRandom. Off under prefers-reduced-motion.
import { G } from '../core/context';
import { ctx, reduced } from '../core/dom';
import { fxRandom } from '../core/rng';
import type { Shot } from '../core/state-types';
import { atWorld } from './perspective';
import { FX } from './fx-state';
import { activeHeroId } from '../systems/formation';

/** how the trail looks (안 B "반짝", 2026-12-12 사용자: "B로하고"; A 잔잔 and C 화려 were fewer/smaller and
 *  more/larger). Every length is logical px at the shot's depth. */
const LOOK = {
  /** seconds between two sparkles of one shot */
  every: 0.028,
  /** how long one lives, seconds (each one ±30%) */
  life: 0.4,
  /** a star's size (specks are half) */
  size: 17,
  /** how far to the side of the shot's line they are dropped at most (along it: each hero's TINTS.along) */
  side: 12,
  /** how fast they drift apart, px/s */
  drift: 38,
  /** the share that are four-pointed stars; the rest are round specks */
  stars: 0.6,
};
const MAX = 220;

/** each hero's sparkles: the bright middle and the glows around it, and where along the shot they are dropped (px
 *  behind its middle, from–to: 루미나's 마력탄 is short, 골디나's 동전 has a long flame tail) */
const TINTS: Record<string, { core: string; glow: string[]; along: [number, number] }> = {
  pungun: { core: '#ffffff', glow: ['#7fe9ff', '#b8f4ff'], along: [8, 38] },
  // (2026-12-12: 베나티아's 깃털 and 로잘리아's 하트 trail a glow behind them, so the sparkles start behind the head)
  venatia: { core: '#ffffff', glow: ['#a9d8ff', '#e9f0ff', '#8fa8ff'], along: [20, 80] },
  rosalia: { core: '#fff2f7', glow: ['#ff6f9e', '#ffb3cf', '#d68bff'], along: [15, 60] },
  yeoncheong: { core: '#fff7d6', glow: ['#ffb43a', '#ffd36a', '#d66bff'], along: [30, 95] },
};

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  total: number;
  size: number;
  star: boolean;
  spin: number;
  angle: number;
  twinkle: number;
  pic: HTMLCanvasElement;
}
const sparkles: Sparkle[] = [];
const due = new WeakMap<Shot, number>();
let lastRun: unknown = null;

/** a star or a speck, drawn once per colour and stamped (white middle, the colour around) */
const pics = new Map<string, HTMLCanvasElement>();
function pic(star: boolean, core: string, glow: string) {
  const key = (star ? 's' : 'd') + core + glow;
  let c = pics.get(key);
  if (c) return c;
  const n = 64,
    h = n / 2;
  c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  const halo = g.createRadialGradient(h, h, 0, h, h, h);
  halo.addColorStop(0, glow);
  halo.addColorStop(0.35, glow + '66');
  halo.addColorStop(1, glow + '00');
  g.fillStyle = halo;
  g.fillRect(0, 0, n, n);
  g.fillStyle = core;
  if (star) {
    // four thin points
    g.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4,
        r = k % 2 ? h * 0.13 : h * 0.95;
      g.lineTo(h + Math.sin(a) * r, h - Math.cos(a) * r);
    }
    g.closePath();
    g.fill();
  } else {
    g.beginPath();
    g.arc(h, h, h * 0.22, 0, Math.PI * 2);
    g.fill();
  }
  pics.set(key, c);
  return c;
}

/** drops the sparkles behind each hover hero's basic shot and ages them (called with the other effects) */
export function updateShotSparkles(dt: number) {
  if (reduced) return;
  // a new run (fx state replaced): nothing left from the last
  if (lastRun !== FX) {
    lastRun = FX;
    sparkles.length = 0;
  }
  for (const p of sparkles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2.5 * dt;
    p.vy *= 1 - 2.5 * dt;
    p.angle += p.spin * dt;
  }
  for (let i = sparkles.length - 1; i >= 0; i--) if (sparkles[i].life <= 0) sparkles.splice(i, 1);
  const tint = TINTS[activeHeroId()] ?? TINTS.pungun;
  for (const s of G.shots) {
    if (!s.basic || s.art !== 'slime' || s.dead) continue;
    let t = (due.get(s) ?? fxRandom() * LOOK.every) - dt;
    while (t <= 0) {
      t += LOOK.every;
      if (sparkles.length >= MAX) continue;
      const star = fxRandom() < LOOK.stars,
        side = (fxRandom() * 2 - 1) * LOOK.side,
        total = LOOK.life * (0.7 + fxRandom() * 0.6),
        out = Math.sign(side || 1);
      sparkles.push({
        // behind the shot's middle: the shot flies up (−y), so behind is +y
        x: s.x + side,
        y: s.y + tint.along[0] + fxRandom() * (tint.along[1] - tint.along[0]),
        vx: out * LOOK.drift * (0.3 + fxRandom() * 0.9),
        vy: LOOK.drift * (fxRandom() - 0.3),
        life: total,
        total,
        size: LOOK.size * (star ? 0.7 + fxRandom() * 0.6 : 0.4 + fxRandom() * 0.3),
        star,
        spin: (fxRandom() - 0.5) * 3,
        angle: fxRandom() * 0.6,
        twinkle: fxRandom() * Math.PI * 2,
        pic: pic(star, tint.core, tint.glow[Math.floor(fxRandom() * tint.glow.length)]),
      });
    }
    due.set(s, t);
  }
}

/** drawn under the shots (the next shot flies over what the last one left), light on light */
export function drawShotSparkles() {
  if (reduced || !sparkles.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of sparkles) {
    const age = 1 - p.life / p.total,
      // pops in within the first tenth, then shrinks away; twinkles while it lives
      grow = age < 0.1 ? age / 0.1 : 1 - (age - 0.1) / 0.9,
      flicker = 0.75 + 0.25 * Math.sin(p.twinkle + G.time * 38),
      d = p.size * 2 * grow * (p.star ? flicker : 1);
    if (d < 0.5) continue;
    atWorld(p.x, p.y, () => {
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.4 + grow) * flicker;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.drawImage(p.pic, -d / 2, -d / 2, d, d);
      ctx.restore();
    });
  }
  ctx.restore();
}
