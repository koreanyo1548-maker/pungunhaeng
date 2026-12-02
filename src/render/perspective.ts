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
// `#view=ref` (2026-12-02, a draft after the user's reference shot): a camera right behind the hero, the whole
// floor the field (no road). The width across and the size shrink separately with depth, so a row stays spread
// over the floor even far away, as the reference's swarm: from where enemies appear (y −70) to the hero,
//   u = (y + 70) / (PLAYER_Y + 70), f = u / (u + c(1 − u)) (c = 1.571),
//   y′ = 240 + 460·f, size s = 0.3 + 0.7·f, width sx = 0.5 + 0.5·f, x′ = 240 + (x − 240)·sx.
// So a row appears at screen y 240 at 0.3× size over half the screen, the boss (y 310) stands at about y 430 at
// about 0.6×, and the hero is at y 700, full size and width (dragging is the same). Above y −70 the mapping goes
// on along its slope (toward the horizon at 190); below the hero it is unchanged. The hero and the enemies are
// drawn 1.45× (render only). The background is drawn here in code for now — sky, far hills and a castle, a floor
// over the whole width with joints moving in and the five lanes, a few trees far out at the sides — until art
// made for this camera comes (docs/codex-art-handoff.md 10장).
import { G } from '../core/context';
import { H, PLAYER_Y, W, canvas, ctx } from '../core/dom';

export type View = 'top' | 'weak' | 'medium' | 'strong' | 'ref';
type Cfg = {
  /** h: screen y of the field's top; s0: size there (provisional, from the plan) */
  h: number;
  s0: number;
  /** ref only: the floor mapping (see the head of the file): `y0` the logical y where enemies appear, shown at
   *  screen `top` with size `s0` and width `sx0`; `py` the hero's screen y; `c` the depth curve; `horizon` the sky's
   *  edge; `hero` and `enemy` their draw scales (on top of the depth's) */
  floor?: boolean;
  y0?: number;
  top?: number;
  sx0?: number;
  py?: number;
  c?: number;
  horizon?: number;
  hero?: number;
  enemy?: number;
  /** the boss's draw scale (instead of `enemy`) */
  boss?: number;
};
const VIEWS: Record<Exclude<View, 'top'>, Cfg> = {
  weak: { h: 100, s0: 0.65 },
  medium: { h: 160, s0: 0.48 },
  strong: { h: 220, s0: 0.32 },
  ref: {
    h: 0,
    s0: 0.3,
    floor: true,
    y0: -70,
    top: 240,
    sx0: 0.5,
    py: 700,
    c: 1.571,
    horizon: 190,
    hero: 1.45,
    enemy: 1.45,
    boss: 2.1,
  },
};
export const view: View = ((typeof location !== 'undefined' &&
  /[#&]view=(weak|medium|strong|ref)\b/.exec(location.hash)?.[1]) ||
  'top') as View;
const cfg: Cfg | null = view === 'top' ? null : VIEWS[view];

/** Whether the field is drawn in perspective now (a run is on screen and a view other than the top is chosen). */
export const perspectiveOn = () => !!cfg && !!G.state && G.mode !== 'title' && G.mode !== 'loading';

const P = PLAYER_Y;
/** screen y, size and width across of a logical y (sx: the width, only the floor view sets it apart from s) */
function depth(y: number): { y: number; s: number; sx?: number } {
  if (cfg!.floor) return floorDepth(y);
  const { h, s0 } = cfg!;
  if (y <= 0) return { y: h + y * (((P - h) * 0.75) / P), s: s0 };
  if (y >= P) return { y, s: 1 };
  const t = y / P;
  return { y: h + (P - h) * (0.75 * t + 0.25 * t * t), s: s0 + (1 - s0) * t };
}
/** the logical y drawn at screen y (the inverse of `depth`) */
function logicalY(sy: number) {
  if (cfg!.floor) return floorLogicalY(sy);
  const { h } = cfg!;
  if (sy <= h) return (sy - h) / (((P - h) * 0.75) / P);
  if (sy >= P) return sy;
  const u = (sy - h) / (P - h);
  return ((-0.75 + Math.sqrt(0.5625 + u)) / 0.5) * P;
}

/** the floor view (ref): f runs 0 (where enemies appear) to 1 (the hero) along a gentle perspective curve */
function floorDepth(y: number) {
  const { y0, top, py, c, s0, sx0 } = cfg as Required<Cfg>,
    u = (y - y0) / (P - y0);
  if (u >= 1) return { y: py + (y - P), s: 1, sx: 1 };
  // above where enemies appear: on along the slope at u = 0 (f′(0) = 1/c), size and width held at their ends
  const f = u <= 0 ? u / c : u / (u + c * (1 - u)),
    g = Math.max(0, f);
  return { y: top + (py - top) * f, s: s0 + (1 - s0) * g, sx: sx0 + (1 - sx0) * g };
}
function floorLogicalY(sy: number) {
  const { y0, top, py, c } = cfg as Required<Cfg>;
  if (sy >= py) return P + (sy - py);
  const f = (sy - top) / (py - top),
    u = f <= 0 ? f * c : (c * f) / (1 - f + c * f);
  return y0 + u * (P - y0);
}

/** Where a logical point is drawn, and how large things are there (identity in the top view). */
export function project(x: number, y: number) {
  if (!perspectiveOn()) return { x, y, s: 1 };
  const d = depth(y);
  return { x: W / 2 + (x - W / 2) * (d.sx ?? d.s), y: d.y, s: d.s };
}

/** what an object is, for the view's extra draw scale: an enemy (`enemy`), the boss (`boss`), or the hero's own
 *  shots and what stays on the hero (`hero`) */
export type Kind = 'enemy' | 'boss' | 'hero';
/** Draws something anchored at logical (x, y) as before, moved to its projected place and scaled there (and by the
 *  view's scale for its kind). */
export function atWorld(x: number, y: number, draw: () => void, kind?: Kind | boolean) {
  if (!perspectiveOn()) return draw();
  const extra =
      kind === 'boss'
        ? (cfg!.boss ?? cfg!.enemy ?? 1)
        : kind === 'hero'
          ? (cfg!.hero ?? 1)
          : kind
            ? (cfg!.enemy ?? 1)
            : 1,
    p = project(x, y),
    k = p.s * extra;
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
/** A vertical band from x0 to x1 over the whole field (or from logical `top` to `bottom`), as the projected
 *  trapezoid (a path to fill). */
export function worldVerticalBand(x0: number, x1: number, top = -400, bottom = H + 100) {
  const a = project(x0, top),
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
  if (cfg!.floor) return drawFloorScene();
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
/** where a logical point of the floor is drawn */
const at = (x: number, y: number) => project(x, y);
function drawFloorScene() {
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
  // the floor: the whole width from the horizon down (no road), stone paving, lighter and hazier far away
  const floor = ctx.createLinearGradient(0, horizon, 0, H);
  floor.addColorStop(0, '#6d6177');
  floor.addColorStop(0.12, '#4f4760');
  floor.addColorStop(1, '#3a3446');
  ctx.fillStyle = floor;
  ctx.fillRect(-20, horizon, W + 40, H - horizon + 20);
  // the far end of the floor (where enemies first show) and below the hero: logical y from `far` to `near`
  const far = logicalYAt(horizon + 2),
    near = H + 100;
  // joints across the whole floor, moving toward the camera with the run (G.scroll)
  const gap = 80,
    span = 12 * gap * 4,
    scroll = G.scroll || 0;
  for (let k = 0; k < span / gap; k++) {
    const y = ((((k * gap + scroll) % span) + span) % span) + far;
    if (y > near) continue;
    const a = at(-400, y),
      b = at(W + 400, y);
    ctx.strokeStyle = `rgba(30,24,40,${0.2 + a.s * 0.35})`;
    ctx.lineWidth = Math.max(0.6, 2 * a.s);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // lines along the floor every 96 px: the five lanes inside (a little brighter), the same paving outside
  for (let k = -4; k <= 9; k++) {
    const x = k * 96,
      lane = k >= 0 && k <= 5;
    ctx.strokeStyle = lane ? 'rgba(240,226,255,0.16)' : 'rgba(30,24,40,0.35)';
    ctx.lineWidth = lane ? 1.6 : 1.2;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const y = far + ((near - far) * i) / 24,
        q = at(x, y);
      if (i) ctx.lineTo(q.x, q.y);
      else ctx.moveTo(q.x, q.y);
    }
    ctx.stroke();
  }
  // a few trees far out at the sides (they leave the screen as they come near), far first
  const every = 360;
  const props: { x: number; y: number }[] = [];
  for (let k = 0; k < span / every + 1; k++) {
    const y = ((((k * every + scroll) % span) + span) % span) + far;
    if (y > near) continue;
    props.push({ x: -300, y }, { x: W + 300, y: y + every / 2 });
  }
  props.sort((a, b) => a.y - b.y);
  for (const p of props) {
    const q = at(p.x, p.y),
      s = q.s;
    if (q.x < -80 || q.x > W + 80) continue;
    ctx.fillStyle = '#1f2d2a';
    ctx.fillRect(q.x - 6 * s, q.y - 60 * s, 12 * s, 60 * s);
    ctx.fillStyle = '#24403a';
    ctx.beginPath();
    ctx.moveTo(q.x, q.y - 230 * s);
    ctx.lineTo(q.x + 62 * s, q.y - 50 * s);
    ctx.lineTo(q.x - 62 * s, q.y - 50 * s);
    ctx.closePath();
    ctx.fill();
  }
  // haze where the floor meets the sky
  const haze = ctx.createLinearGradient(0, horizon - 6, 0, horizon + 70);
  haze.addColorStop(0, '#c48fa0cc');
  haze.addColorStop(1, '#c48fa000');
  ctx.fillStyle = haze;
  ctx.fillRect(-20, horizon - 6, W + 40, 76);
  ctx.restore();
}
/** the logical y at a screen y (for the floor's far end) */
const logicalYAt = (sy: number) => logicalY(sy);
