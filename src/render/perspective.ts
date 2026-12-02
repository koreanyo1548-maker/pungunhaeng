// 원근 시점 테스트 (2026-12-02; the user's plan "원근형 후방 시점 테스트", then their reference shot): the same game seen
// from right behind the hero. Only drawing changes: G's positions, sizes and speeds are never touched, so the rules,
// collisions and seeded runs stay the same. On by default since 2026-12-02 (the user's call); `#view=top` in the
// address shows the old top view (reload to change). (The weak, medium and strong views of the first step were removed on 2026-12-02: the user
// chose this one.)
//
// The projection (render only): the whole floor is the field. The width across and the size shrink separately with
// depth, so a row stays spread over the floor even far away, as the reference's swarm. From where enemies appear
// (y −70) to the hero,
//   u = (y + 70) / (PLAYER_Y + 70), f = u / (u + c(1 − u)) (c = 1.571),
//   y′ = 240 + 460·f, size s = 0.3 + 0.7·f, width sx = 0.5 + 0.5·f, x′ = 240 + (x − 240)·sx.
// A row appears at screen y 240 at 0.3× size over half the screen, the boss (y 310) stands at about y 430, the hero
// at y 700 full size and width (dragging is the same). Above y −70 the mapping goes on along its slope (toward the
// horizon at 190); below the hero it is unchanged.
//
// Each object is drawn as before inside a transform that moves its anchor to the projected point and scales it there
// (atWorld). Extra draw scales by kind: the hero, its shots and what stays on it 1.45×, enemies 1.45×, the boss
// 2.1×; what lies on the floor (rings, shockwaves, footprints) is squashed flat into an ellipse. Shots turn to the
// way they move on screen. Columns (천마군림 and the like) become beams narrowing into the distance; 무아지경
// streaks out from the vanishing point; a 필살기 rolls a wave forward along the floor. Screen-wide things (banners,
// flashes, the boss's intro, the time-stop tint, shaking) stay as they are.
//
// The background is drawn here in code for now — sky, far hills and a castle, a floor over the whole width with
// joints moving in and the five lanes, a few trees far out at the sides — until art made for this camera comes
// (docs/codex-art-handoff.md 10장).
import { G } from '../core/context';
import { on } from '../core/events';
import { H, PLAYER_Y, W, ctx } from '../core/dom';
import { DRAW_SCALE, perspectiveView } from '../core/view';

export type View = 'top' | 'ref';
// (2026-12-02: the perspective view is the default, the user's call; `#view=top` in the address shows the old top
// view. Which view it is, and the hit sizes that go with it, live in core/view.ts.)
export const view: View = perspectiveView ? 'ref' : 'top';
const ON = view === 'ref';
/** the floor mapping (see above) */
const Y0 = -70,
  TOP = 240,
  PY = 700,
  C = 1.571,
  S0 = 0.3,
  SX0 = 0.5,
  HORIZON = 190;
/** extra draw scales: the hero (and its shots), enemies, the boss; and how flat what lies on the floor is drawn */
const SCALE = DRAW_SCALE,
  FLAT = 0.42;

/** Whether the field is drawn in perspective now (a run is on screen and the ref view is chosen). */
export const perspectiveOn = () => ON && !!G.state && G.mode !== 'title' && G.mode !== 'loading';

const P = PLAYER_Y;
/** screen y, size and width across of a logical y */
function depth(y: number) {
  const u = (y - Y0) / (P - Y0);
  if (u >= 1) return { y: PY + (y - P), s: 1, sx: 1 };
  // above where enemies appear: on along the slope at u = 0 (f′(0) = 1/c), size and width held at their ends
  const f = u <= 0 ? u / C : u / (u + C * (1 - u)),
    g = Math.max(0, f);
  return { y: TOP + (PY - TOP) * f, s: S0 + (1 - S0) * g, sx: SX0 + (1 - SX0) * g };
}
/** the logical y drawn at screen y (the inverse of `depth`) */
function logicalY(sy: number) {
  if (sy >= PY) return P + (sy - PY);
  const f = (sy - TOP) / (PY - TOP),
    u = f <= 0 ? f * C : (C * f) / (1 - f + C * f);
  return Y0 + u * (P - Y0);
}

/** Where a logical point is drawn, and how large things are there (identity in the top view). */
export function project(x: number, y: number) {
  if (!perspectiveOn()) return { x, y, s: 1 };
  const d = depth(y);
  return { x: W / 2 + (x - W / 2) * d.sx, y: d.y, s: d.s };
}

/** what an object is, for its extra draw scale: an enemy, the boss, the hero's own (its shots, what stays on it), or
 *  something lying on the floor (`flat`: drawn as an ellipse) */
export type Kind = 'enemy' | 'boss' | 'hero' | 'flat';
/** Draws something anchored at logical (x, y) as before, moved to its projected place and scaled there (and by its
 *  kind). `turn` rotates it about the anchor (radians, for shots). */
export function atWorld(x: number, y: number, draw: () => void, kind?: Kind, turn = 0) {
  if (!perspectiveOn()) return draw();
  const p = project(x, y),
    k = p.s * (kind === 'enemy' || kind === 'boss' || kind === 'hero' ? SCALE[kind] : 1);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (turn) ctx.rotate(turn);
  ctx.scale(k, kind === 'flat' ? k * FLAT : k);
  ctx.translate(-x, -y);
  draw();
  ctx.restore();
}
/** A shot: at its projected place, as large as the hero draws it, turned to the way it moves on screen. */
export function atShot(sh: { x: number; y: number; vx?: number; vy?: number }, draw: () => void) {
  if (!perspectiveOn()) return draw();
  const vx = sh.vx ?? 0,
    vy = sh.vy ?? 900,
    p = project(sh.x, sh.y),
    q = project(sh.x + vx * 0.03, sh.y - vy * 0.03),
    turn = Math.atan2(q.x - p.x, p.y - q.y) - Math.atan2(vx, vy);
  atWorld(sh.x, sh.y, draw, 'hero', turn);
}

/** how high a 운석 flies above the floor where enemies appear (screen px); it comes down to the floor at the hero's
 *  line, where it hits */
const AIR = 230;
const liftAt = (y: number) => {
  const u = (y - Y0) / (P - Y0);
  return AIR * Math.min(1, Math.max(0, 1 - u));
};
/** Something falling from the sky (a 운석): its shadow on the floor where it is, and itself lifted above it, turned
 *  to the way it moves on screen; it lands at the hero's line. In the top view it is drawn as before. */
export function atAir(h: { x: number; y: number; vx?: number; vy?: number }, draw: () => void) {
  if (!perspectiveOn()) return draw();
  const p = project(h.x, h.y),
    vx = h.vx ?? 0,
    vy = h.vy ?? 600,
    q = project(h.x + vx * 0.03, h.y + vy * 0.03),
    from = { x: p.x, y: p.y - liftAt(h.y) },
    to = { x: q.x, y: q.y - liftAt(h.y + vy * 0.03) },
    turn = Math.atan2(to.x - from.x, from.y - to.y) - Math.atan2(vx, -vy);
  // the shadow: darker and tighter as it comes down
  const lift = liftAt(h.y),
    k = 1 - lift / AIR;
  ctx.save();
  ctx.fillStyle = `rgba(10,6,18,${0.18 + 0.3 * k})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 34 * p.s * (0.6 + 0.4 * k), 34 * p.s * FLAT * (0.6 + 0.4 * k), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(turn);
  ctx.scale(p.s, p.s);
  ctx.translate(-h.x, -h.y);
  draw();
  ctx.restore();
}

/** 엽전 or an item (A, 2026-12-02): it lies on the floor where it fell and comes with the floor (systems/loop.ts);
 *  its pop out of the kill is a hop above that spot (`HOP` s, up to `HOP_UP` px), with a shadow under it. As large
 *  as the hero's things. */
const HOP = 0.5,
  HOP_UP = 70;
export function atPickup(pk: { x: number; y: number; life: number }, draw: () => void) {
  if (!perspectiveOn()) return draw();
  const t = (10 - pk.life) / HOP,
    p = project(pk.x, pk.y),
    k = p.s * SCALE.hero,
    lift = t < 1 ? HOP_UP * Math.sin(Math.PI * t) * p.s : 0;
  if (lift > 1) {
    ctx.save();
    ctx.fillStyle = 'rgba(10,6,18,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 6 * p.s, 14 * k, 14 * k * FLAT, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(p.x, p.y - lift);
  ctx.scale(k, k);
  ctx.translate(-pk.x, -pk.y);
  draw();
  ctx.restore();
}

/** Draws the hero (and what stays on it) at its projected place, larger (SCALE.hero). */
export function atHero(draw: () => void) {
  atWorld(G.player.x, G.player.y, draw, 'hero');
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

/** Draws the floor scene over the flat background in the ref view (render/renderer.ts, after background()). */
export function projectBackground() {
  if (perspectiveOn()) drawFloorScene();
}

// ---- 무아지경 and the 필살기 on the floor
/** streaks out from the vanishing point of the floor's lines (screen (240, −220)): a few faint ones while running,
 *  many bright fast ones in 무아지경 */
function drawSpeedLines(horizon: number) {
  const hyper = G.mode === 'play' && G.state.hyper > 0,
    n = hyper ? 40 : 12,
    vx = W / 2,
    vy = TOP - (PY - TOP) * (SX0 / (1 - SX0)),
    p0 = (horizon + 8 - vy) / (H - vy),
    speed = hyper ? 2.4 : 0.55;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const bx = -260 + ((i * 997) % n) * ((W + 520) / n),
      p = p0 + ((((G.time * speed + i * 0.618) % 1) + 1) % 1) * (1 - p0),
      len = (hyper ? 0.12 : 0.05) * p,
      x1 = vx + (bx - vx) * p,
      y1 = vy + (H - vy) * p,
      x2 = vx + (bx - vx) * Math.min(1.2, p + len),
      y2 = vy + (H - vy) * Math.min(1.2, p + len);
    ctx.strokeStyle = hyper ? '#e6fff4' : '#f3e2c4';
    ctx.globalAlpha = (hyper ? 0.55 : 0.12) * Math.min(1, (p - p0) * 6);
    ctx.lineWidth = (hyper ? 3 : 1.5) * p;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}
/** the game time of the last 필살기 (render only) */
let blastAt = -9;
on('blast', () => (blastAt = G.time));
const WAVE = 0.7;
/** a 필살기 rolls a bright wave forward along the whole floor, from the hero to the far end */
function drawBlastWave(far: number) {
  const age = G.time - blastAt;
  if (age < 0 || age > WAVE) return;
  const k = age / WAVE,
    eased = 1 - (1 - k) * (1 - k),
    y = P - (P - far) * eased,
    a = project(-400, y),
    b = project(W + 400, y),
    thick = 46 * a.s;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, a.y - thick, 0, a.y + thick);
  g.addColorStop(0, 'rgba(255,245,196,0)');
  g.addColorStop(0.5, `rgba(255,245,196,${0.75 * (1 - k)})`);
  g.addColorStop(1, 'rgba(255,245,196,0)');
  ctx.fillStyle = g;
  ctx.fillRect(Math.min(a.x, b.x) - 20, a.y - thick, Math.abs(b.x - a.x) + 40, thick * 2);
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
  const horizon = HORIZON;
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
  const far = logicalY(horizon + 2),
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
  drawSpeedLines(horizon);
  drawBlastWave(far);
  // haze where the floor meets the sky
  const haze = ctx.createLinearGradient(0, horizon - 6, 0, horizon + 70);
  haze.addColorStop(0, '#c48fa0cc');
  haze.addColorStop(1, '#c48fa000');
  ctx.fillStyle = haze;
  ctx.fillRect(-20, horizon - 6, W + 40, 76);
  ctx.restore();
}
