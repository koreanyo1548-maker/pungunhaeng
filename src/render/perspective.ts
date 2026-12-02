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
//
// `#view=ref` (2026-12-02, a draft after the user's reference shot): a camera right behind the hero. A true
// pinhole projection (s = 1 / (1 + k(1 − t)), far things shrink fast toward a horizon at about a quarter of the
// screen), the hero and the enemies drawn larger (render only) and the hero lower, and a background drawn here in code for now — sky, far hills, a stone
// road with moving joints and lane lines, lanterns and trees standing along both sides — until art made for this
// camera comes (docs/codex-art-handoff.md 10장). The hero's x on screen is still its logical x, so dragging is
// the same.
import { G } from '../core/context';
import { H, PLAYER_Y, W, canvas, ctx } from '../core/dom';

export type View = 'top' | 'weak' | 'medium' | 'strong' | 'ref';
type Cfg = {
  /** h: screen y of the field's top; s0: size there (provisional, from the plan) */
  h: number;
  s0: number;
  /** ref only: a pinhole camera; `horizon` is where s reaches 0, `py` the hero's screen y, `hero` its draw scale,
   *  `enemy` the enemies' draw scale (on top of the depth's, to stand by the larger hero) */
  pinhole?: boolean;
  horizon?: number;
  py?: number;
  hero?: number;
  enemy?: number;
};
const VIEWS: Record<Exclude<View, 'top'>, Cfg> = {
  weak: { h: 100, s0: 0.65 },
  medium: { h: 160, s0: 0.48 },
  strong: { h: 220, s0: 0.32 },
  ref: { h: 0, s0: 0.2, pinhole: true, horizon: 190, py: 700, hero: 1.45, enemy: 1.45 },
};
export const view: View = ((typeof location !== 'undefined' &&
  /[#&]view=(weak|medium|strong|ref)\b/.exec(location.hash)?.[1]) ||
  'top') as View;
const cfg: Cfg | null = view === 'top' ? null : VIEWS[view];
/** the pinhole camera's k: s0 at the field's top (t = 0), 1 at the hero */
const K = cfg?.pinhole ? 1 / cfg.s0 - 1 : 0;

/** Whether the field is drawn in perspective now (a run is on screen and a view other than the top is chosen). */
export const perspectiveOn = () => !!cfg && !!G.state && G.mode !== 'title' && G.mode !== 'loading';

const P = PLAYER_Y;
/** screen y and size of a logical y */
function depth(y: number) {
  if (cfg!.pinhole) return pinDepth(y);
  const { h, s0 } = cfg!;
  if (y <= 0) return { y: h + y * (((P - h) * 0.75) / P), s: s0 };
  if (y >= P) return { y, s: 1 };
  const t = y / P;
  return { y: h + (P - h) * (0.75 * t + 0.25 * t * t), s: s0 + (1 - s0) * t };
}
/** the logical y drawn at screen y (the inverse of `depth`) */
function logicalY(sy: number) {
  if (cfg!.pinhole) return pinLogicalY(sy);
  const { h } = cfg!;
  if (sy <= h) return (sy - h) / (((P - h) * 0.75) / P);
  if (sy >= P) return sy;
  const u = (sy - h) / (P - h);
  return ((-0.75 + Math.sqrt(0.5625 + u)) / 0.5) * P;
}

/** the pinhole camera (view ref): the ground at depth t sits (py − horizon)·s below the horizon; below the hero it
 *  goes on along the slope at the hero, s staying 1 */
function pinDepth(y: number) {
  const { horizon, py } = cfg as Required<Cfg>;
  const t = y / P;
  if (t >= 1) return { y: py + (y - P) * (((py - horizon) * K) / P), s: 1 };
  const s = 1 / (1 + K * (1 - t));
  return { y: horizon + (py - horizon) * s, s };
}
function pinLogicalY(sy: number) {
  const { horizon, py } = cfg as Required<Cfg>;
  if (sy >= py) return P + (sy - py) / (((py - horizon) * K) / P);
  const s = Math.max(1e-4, (sy - horizon) / (py - horizon));
  return (1 - (1 / s - 1) / K) * P;
}

/** Where a logical point is drawn, and how large things are there (identity in the top view). */
export function project(x: number, y: number) {
  if (!perspectiveOn()) return { x, y, s: 1 };
  const d = depth(y);
  return { x: W / 2 + (x - W / 2) * d.s, y: d.y, s: d.s };
}

/** Draws something anchored at logical (x, y) as before, moved to its projected place and scaled there (an enemy
 *  also by the view's `enemy` scale). */
export function atWorld(x: number, y: number, draw: () => void, enemy = false) {
  if (!perspectiveOn()) return draw();
  const p = project(x, y),
    k = p.s * (enemy ? (cfg!.enemy ?? 1) : 1);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(k, k);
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

/** Draws the hero (and what stays on it) at its projected place; view ref also draws it larger (cfg.hero). */
export function atHero(draw: () => void) {
  if (!perspectiveOn()) return draw();
  const x = G.player.x,
    y = G.player.y,
    p = project(x, y),
    k = p.s * (cfg!.hero ?? 1);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(k, k);
  ctx.translate(-x, -y);
  draw();
  ctx.restore();
}

// ---- the background: drawn flat as before, copied, then laid back down in thin strips
let copy: HTMLCanvasElement | null = null;
const STRIP = 2;
/** Re-lays the flat background just drawn on the canvas in perspective: fog above the field's top and at the sides
 *  where the far field is narrower, then the field in strips of STRIP screen pixels. */
export function projectBackground() {
  if (!perspectiveOn()) return;
  if (cfg!.pinhole) return drawRoadScene();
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

// ---- view ref: the background drawn in code (a stand-in until art for this camera comes)
const SKY = ['#120d2b', '#3a2a5e', '#8a5a8f', '#d79aa6'];
/** a fixed ridge line across the screen (no randomness: the same every frame) */
function ridge(base: number, amp: number, seed: number) {
  ctx.beginPath();
  ctx.moveTo(-10, H);
  for (let x = -10; x <= W + 10; x += 12)
    ctx.lineTo(x, base - amp * (0.55 + 0.45 * Math.sin(x * 0.013 + seed) * Math.cos(x * 0.031 + seed * 2)));
  ctx.lineTo(W + 10, H);
  ctx.closePath();
}
/** ground x at a logical x and depth (screen) */
const at = (x: number, y: number) => project(x, y);
function drawRoadScene() {
  const { horizon } = cfg as Required<Cfg>;
  ctx.save();
  // sky, a moon, far hills and a castle against the dusk
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 10);
  SKY.forEach((c, i) => sky.addColorStop(i / (SKY.length - 1), c));
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, W + 40, horizon + 30);
  ctx.fillStyle = '#f4e6c8';
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(372, 92, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#4a3768';
  ridge(horizon + 4, 46, 1.3);
  ctx.fill();
  ctx.fillStyle = '#33264d';
  ridge(horizon + 6, 26, 4.1);
  ctx.fill();
  // the castle: a few towers on the left hill
  ctx.fillStyle = '#2a1f40';
  for (const [x, w, h] of [
    [70, 14, 46],
    [88, 22, 30],
    [112, 10, 54],
    [124, 18, 26],
  ]) {
    ctx.fillRect(x, horizon - h, w, h + 8);
    ctx.beginPath();
    ctx.moveTo(x - 3, horizon - h);
    ctx.lineTo(x + w / 2, horizon - h - 14);
    ctx.lineTo(x + w + 3, horizon - h);
    ctx.fill();
  }
  // the ground beside the road (dark grass), lighter toward the horizon (haze)
  const grass = ctx.createLinearGradient(0, horizon, 0, H);
  grass.addColorStop(0, '#5a4870');
  grass.addColorStop(0.15, '#2c3a3a');
  grass.addColorStop(1, '#1a2622');
  ctx.fillStyle = grass;
  ctx.fillRect(-20, horizon, W + 40, H - horizon + 20);
  // the road: the field's width (x 0 to 480), from far away to below the screen
  // (the corners are at the hero's depth: up to it ground lines run straight to the vanishing point; below it
  // nothing narrows, so a road piece goes straight down to the screen's bottom)
  const far = -6 * P,
    near = H + 200;
  const road = (x0: number, x1: number) => {
    const a = at(x0, far),
      b = at(x1, far),
      c = at(x1, P),
      d = at(x0, P);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(c.x, H + 20);
    ctx.lineTo(d.x, H + 20);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
  };
  const stone = ctx.createLinearGradient(0, horizon, 0, H);
  stone.addColorStop(0, '#6e6378');
  stone.addColorStop(0.3, '#4c4558');
  stone.addColorStop(1, '#3d3748');
  ctx.fillStyle = stone;
  road(-14, W + 14);
  ctx.fill();
  // curbs along both edges
  ctx.fillStyle = '#7d6f86';
  road(-14, 4);
  ctx.fill();
  road(W - 4, W + 14);
  ctx.fill();
  // joints across the road, moving toward the camera with the run (G.scroll)
  const gap = 90,
    span = 8 * P,
    scroll = G.scroll || 0;
  ctx.lineWidth = 1;
  for (let k = 0; k < span / gap; k++) {
    const y = ((((k * gap + scroll) % span) + span) % span) - (span - (H + 100));
    if (y < far || y > near) continue;
    const a = at(0, y),
      b = at(W, y);
    ctx.strokeStyle = `rgba(28,22,38,${Math.min(0.55, 0.15 + a.s * 0.5)})`;
    ctx.lineWidth = Math.max(0.5, 2.2 * a.s);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // the five lanes, faintly
  ctx.strokeStyle = 'rgba(235,220,255,0.08)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 5; i++) {
    const a = at(i * 96, far),
      b = at(i * 96, P);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(b.x, H + 20);
    ctx.stroke();
  }
  // lanterns and trees standing beside the road, far first
  const props: { x: number; y: number; tree: boolean }[] = [];
  const every = 260;
  for (let k = 0; k < span / every; k++) {
    const y = ((((k * every + scroll) % span) + span) % span) - (span - (H + 100));
    if (y < far || y > near) continue;
    props.push({ x: -70, y, tree: k % 2 === 0 }, { x: W + 70, y: y + every / 2, tree: k % 2 === 1 });
  }
  props.sort((a, b) => a.y - b.y);
  for (const p of props) {
    const q = at(p.x, p.y);
    if (q.y < horizon || q.y > H + 300) continue;
    const s = q.s;
    if (p.tree) {
      ctx.fillStyle = '#1f2d2a';
      ctx.fillRect(q.x - 6 * s, q.y - 60 * s, 12 * s, 60 * s);
      ctx.fillStyle = '#24403a';
      ctx.beginPath();
      ctx.moveTo(q.x, q.y - 230 * s);
      ctx.lineTo(q.x + 62 * s, q.y - 50 * s);
      ctx.lineTo(q.x - 62 * s, q.y - 50 * s);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#2a2236';
      ctx.fillRect(q.x - 4 * s, q.y - 150 * s, 8 * s, 150 * s);
      ctx.fillStyle = '#ffd890';
      ctx.globalAlpha = 0.9;
      ctx.fillRect(q.x - 11 * s, q.y - 172 * s, 22 * s, 24 * s);
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.arc(q.x, q.y - 160 * s, 46 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  // haze where the road meets the sky
  const haze = ctx.createLinearGradient(0, horizon - 6, 0, horizon + 70);
  haze.addColorStop(0, '#c48fa0cc');
  haze.addColorStop(1, '#c48fa000');
  ctx.fillStyle = haze;
  ctx.fillRect(-20, horizon - 6, W + 40, 76);
  ctx.restore();
}
