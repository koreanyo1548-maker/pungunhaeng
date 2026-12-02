// 원근 시점 테스트 (1단계, 2026-12-02; the user's plan "원근형 후방 시점 테스트"): the same game seen from behind and
// above. Only drawing changes: G's positions, sizes and speeds are never touched, so the rules, collisions and seeded
// runs stay the same. Off by default (the top view); `#view=weak`, `#view=medium` or `#view=strong` in the address
// turns it on (reload to change).
//
// The projection (render only): for a logical y from 0 (the top) to PLAYER_Y (the hero),
//   t = y / PLAYER_Y, s = s0 + (1 − s0)·t, x′ = 240 + (x − 240)·s, y′ = h + (PLAYER_Y − h)·(0.75t + 0.25t²)
// h is where the top of the field sits on screen and s0 how small things are there. At the hero (t = 1) nothing
// moves or scales, so dragging and the 근접 ×3 line feel the same. Above the top y′ goes on along the edge's slope
// and s stays at s0; below the hero nothing changes (so the field still reaches the screen's bottom).
//
// 1단계 draws in perspective: the background (redrawn in thin strips), enemies (far first, so near ones hide the
// ones behind), shots, 엽전 and items, 운석 and 죽창 with their warnings, the 권능 결정체 (aura, mark, flight),
// sparks, rings and labels. Not yet (2단계): skill and painted effects, PixelFX, the boss's warnings and trails,
// footprints. Each object is drawn as before inside a transform that moves its anchor to the projected point and
// scales it there.
import { G } from '../core/context';
import { H, PLAYER_Y, W, canvas, ctx } from '../core/dom';

export type View = 'top' | 'weak' | 'medium' | 'strong';
/** h: screen y of the field's top; s0: size there (provisional, from the plan) */
const VIEWS = {
  weak: { h: 100, s0: 0.65 },
  medium: { h: 160, s0: 0.48 },
  strong: { h: 220, s0: 0.32 },
};
export const view: View = ((typeof location !== 'undefined' &&
  /[#&]view=(weak|medium|strong)\b/.exec(location.hash)?.[1]) ||
  'top') as View;
const cfg = view === 'top' ? null : VIEWS[view];

/** Whether the field is drawn in perspective now (a run is on screen and a view other than the top is chosen). */
export const perspectiveOn = () => !!cfg && !!G.state && G.mode !== 'title' && G.mode !== 'loading';

const P = PLAYER_Y;
/** screen y and size of a logical y */
function depth(y: number) {
  const { h, s0 } = cfg!;
  if (y <= 0) return { y: h + y * (((P - h) * 0.75) / P), s: s0 };
  if (y >= P) return { y, s: 1 };
  const t = y / P;
  return { y: h + (P - h) * (0.75 * t + 0.25 * t * t), s: s0 + (1 - s0) * t };
}
/** the logical y drawn at screen y (the inverse of `depth`) */
function logicalY(sy: number) {
  const { h } = cfg!;
  if (sy <= h) return (sy - h) / (((P - h) * 0.75) / P);
  if (sy >= P) return sy;
  const u = (sy - h) / (P - h);
  return ((-0.75 + Math.sqrt(0.5625 + u)) / 0.5) * P;
}

/** Where a logical point is drawn, and how large things are there (identity in the top view). */
export function project(x: number, y: number) {
  if (!perspectiveOn()) return { x, y, s: 1 };
  const d = depth(y);
  return { x: W / 2 + (x - W / 2) * d.s, y: d.y, s: d.s };
}

/** Draws something anchored at logical (x, y) as before, moved to its projected place and scaled there. */
export function atWorld(x: number, y: number, draw: () => void) {
  if (!perspectiveOn()) return draw();
  const p = project(x, y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.s, p.s);
  ctx.translate(-x, -y);
  draw();
  ctx.restore();
}

/** A copy of the list ordered far to near (the game's own list is never reordered). */
export const farFirst = <T extends { y: number }>(list: T[]): T[] =>
  perspectiveOn() ? [...list].sort((a, b) => a.y - b.y) : list;

/** A vertical warning line at logical x over the whole field, as the projected (slanted) line. */
export function worldVerticalLine(x: number) {
  const a = project(x, -400),
    b = project(x, H + 100);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
}
/** A vertical band from x0 to x1 over the whole field, as the projected trapezoid (a path to fill). */
export function worldVerticalBand(x0: number, x1: number) {
  const top = -400,
    bottom = H + 100,
    a = project(x0, top),
    b = project(x1, top),
    c = project(x1, bottom),
    d = project(x0, bottom);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
}

// ---- the background: drawn flat as before, copied, then laid back down in thin strips
let copy: HTMLCanvasElement | null = null;
const STRIP = 2;
/** Re-lays the flat background just drawn on the canvas in perspective: fog above the field's top and at the sides
 *  where the far field is narrower, then the field in strips of STRIP screen pixels. */
export function projectBackground() {
  if (!perspectiveOn()) return;
  if (!copy) {
    copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
  }
  const g = copy.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(canvas, 0, 0);
  const ky = canvas.height / H;
  ctx.save();
  // fog: the sky over the field's top and the dark at its narrow sides
  const fog = ctx.createLinearGradient(0, 0, 0, H);
  fog.addColorStop(0, '#0b0a14');
  fog.addColorStop(cfg!.h / H, '#1b1830');
  fog.addColorStop(1, '#141220');
  ctx.fillStyle = fog;
  ctx.fillRect(-20, -20, W + 40, H + 40);
  const top = Math.max(0, Math.floor(depth(0).y));
  for (let sy = top; sy < H; sy += STRIP) {
    const y0 = logicalY(sy),
      y1 = logicalY(sy + STRIP),
      s = depth((y0 + y1) / 2).s,
      src0 = Math.max(0, y0),
      src1 = Math.min(H, y1);
    if (src1 <= src0) continue;
    const w = W * s;
    ctx.drawImage(copy, 0, src0 * ky, canvas.width, (src1 - src0) * ky, W / 2 - w / 2, sy, w, STRIP + 0.5);
  }
  // a soft haze where the field meets the sky
  const haze = ctx.createLinearGradient(0, top - 10, 0, top + 90);
  haze.addColorStop(0, '#1b1830ff');
  haze.addColorStop(1, '#1b183000');
  ctx.fillStyle = haze;
  ctx.fillRect(-20, top - 10, W + 40, 100);
  ctx.restore();
}
