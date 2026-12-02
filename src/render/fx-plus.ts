// 이펙트 보강·주인공 시인성 시안 (2026-12-02, `#fx=plus` in the address; off by default). Ideas taken from the
// three.js VFX tools the user looked at (a black hole that pulls in and swirls, star sparkles, a hero that reads
// clearly over the effects), done in the 2D canvas the game already draws with: additive light, trails and a few
// hundred particles at most. Display only: the effect stream (fxRnd), never the game's randomness, and nothing here
// changes the game.
//   - 광역 (풍운객's 필살기): a black hole opens mid-field; motes spiral into it faster and faster (0.55 s), then
//     it bursts outward with a flash and a ring lying on the floor.
//   - a kill: a few four-point star sparkles in additive light.
//   - the hero: a soft dark disc on the floor under it, a cool rim of light around it, and it is drawn above the
//     effects, so it never drowns in them.
// In the perspective view every point goes through the projection (render/perspective.ts).
import { G } from '../core/context';
import { ctx, reduced } from '../core/dom';
import { on } from '../core/events';
import { fxRnd } from '../core/math';
import { HEROES } from '../data/heroes';
import { project } from './perspective';

export const fxPlus = typeof location !== 'undefined' && /[#&]fx=plus\b/.test(location.hash);

// ---- 광역: the black hole
type Mote = { a: number; r0: number; spin: number; size: number; hue: number; px?: number; py?: number };
type Hole = { t0: number; x: number; y: number; motes: Mote[] };
let hole: Hole | null = null;
const PULL = 0.55,
  BURST = 0.4;
on('blast', () => {
  if (!fxPlus || !G.state || (HEROES[G.state.hero]?.blast ?? 'clear') !== 'clear') return;
  const n = reduced ? 50 : 140;
  hole = {
    t0: G.time,
    x: 240,
    y: 360,
    motes: Array.from({ length: n }, () => ({
      a: fxRnd(0, Math.PI * 2),
      r0: fxRnd(70, 260),
      spin: fxRnd(5, 9),
      size: fxRnd(1.5, 3.6),
      hue: fxRnd(190, 290),
    })),
  };
});

/** a point of the hole's swirl in logical space, then on screen */
const at = (x: number, y: number) => project(x, y);

function drawHole() {
  if (!hole) return;
  const age = G.time - hole.t0;
  if (age < 0 || age > PULL + BURST) {
    hole = null;
    return;
  }
  const c = at(hole.x, hole.y);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (age < PULL) {
    // pulling in: each mote spirals toward the centre, faster as it closes, leaving a short streak
    const k = age / PULL,
      ease = k * k;
    for (const m of hole.motes) {
      const r = m.r0 * (1 - ease) + 4,
        a = m.a + m.spin * k * k * 1.6,
        // the swirl lies on the floor: flatter up and down
        p = at(hole.x + Math.cos(a) * r, hole.y + Math.sin(a) * r * 0.55);
      const lum = 55 + 35 * k;
      ctx.strokeStyle = `hsla(${m.hue},95%,${lum}%,${0.35 + 0.6 * k})`;
      ctx.lineWidth = m.size * p.s * 1.6;
      ctx.beginPath();
      ctx.moveTo(m.px ?? p.x, m.py ?? p.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      m.px = p.x;
      m.py = p.y;
    }
    // the core: a dark eye with a bright rim that tightens
    ctx.globalCompositeOperation = 'source-over';
    const R = (26 + 30 * (1 - k)) * c.s;
    ctx.fillStyle = 'rgba(6,2,16,0.85)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, R, R * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const rim = ctx.createRadialGradient(c.x, c.y, R * 0.7, c.x, c.y, R * 1.9);
    rim.addColorStop(0, 'rgba(190,140,255,0.9)');
    rim.addColorStop(0.4, 'rgba(110,200,255,0.45)');
    rim.addColorStop(1, 'rgba(110,200,255,0)');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, R * 1.9, R * 1.9 * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // bursting out: a white flash, the motes thrown outward, a ring running out along the floor
    const k = (age - PULL) / BURST,
      fade = 1 - k;
    const flash = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 220 * c.s * (0.5 + k));
    flash.addColorStop(0, `rgba(255,255,255,${0.9 * fade})`);
    flash.addColorStop(0.35, `rgba(200,170,255,${0.5 * fade})`);
    flash.addColorStop(1, 'rgba(120,200,255,0)');
    ctx.fillStyle = flash;
    ctx.fillRect(c.x - 400, c.y - 400, 800, 800);
    for (const m of hole.motes) {
      const r = 10 + m.r0 * 1.8 * Math.sqrt(k),
        p = at(hole.x + Math.cos(m.a * 3) * r, hole.y + Math.sin(m.a * 3) * r * 0.55),
        q = at(hole.x + Math.cos(m.a * 3) * r * 0.85, hole.y + Math.sin(m.a * 3) * r * 0.85 * 0.55);
      ctx.strokeStyle = `hsla(${m.hue},95%,75%,${0.8 * fade})`;
      ctx.lineWidth = m.size * p.s * 1.4;
      ctx.beginPath();
      ctx.moveTo(q.x, q.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(220,240,255,${0.7 * fade})`;
    ctx.lineWidth = 4 * fade + 1;
    const R = (40 + 420 * k) * c.s;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, R, R * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// ---- a kill: star sparkles
type Spark = { x: number; y: number; t0: number; dx: number; dy: number; size: number; hue: number };
const sparks: Spark[] = [];
const SPARK = 0.38;
on('kill', ({ e }) => {
  if (!fxPlus || !e) return;
  const n = reduced ? 2 : 5;
  for (let i = 0; i < n; i++)
    sparks.push({
      x: e.x,
      y: e.y,
      t0: G.time,
      dx: fxRnd(-60, 60),
      dy: fxRnd(-60, 30),
      size: fxRnd(7, 14),
      hue: fxRnd(35, 60),
    });
  if (sparks.length > 80) sparks.splice(0, sparks.length - 80);
});
function star(x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      rr = i % 2 ? r * 0.22 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}
function drawSparks() {
  if (!sparks.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i],
      k = (G.time - s.t0) / SPARK;
    if (k < 0 || k >= 1) {
      sparks.splice(i, 1);
      continue;
    }
    const p = at(s.x + s.dx * k, s.y + s.dy * k),
      grow = Math.sin(Math.PI * k);
    ctx.fillStyle = `hsla(${s.hue},100%,82%,${0.9 * (1 - k)})`;
    star(p.x, p.y, s.size * grow * p.s * 1.45);
    ctx.fill();
  }
  ctx.restore();
}

/** The added effects, drawn over the field's effects and under the hero (render/renderer.ts). */
export function drawFxPlus() {
  if (!fxPlus || !G.state) return;
  drawHole();
  drawSparks();
}

/** the hero's soft dark disc on the floor, drawn before the hero (only with `#fx=plus`) */
export function drawHeroFloor() {
  if (!fxPlus || !G.player || G.player.hp <= 0) return;
  const p = project(G.player.x, G.player.y + 30);
  ctx.save();
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 80 * p.s * 1.45);
  g.addColorStop(0, 'rgba(8,4,18,0.55)');
  g.addColorStop(1, 'rgba(8,4,18,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 80 * p.s * 1.45, 30 * p.s * 1.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
