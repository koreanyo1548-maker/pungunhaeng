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
//   y′ = 136 + 540·f, size and width s = 0.5 + 0.5·f, x′ = 240 + (x − 240)·s.
// (2026-12-02: size and width shrink alike, so faces, lanes and hits agree at every depth; before, the size went down
// to 0.3 and the width to 0.5.) A row appears at screen y 136 (17%) at half size over half the screen, the boss stands
// far away (y 180, entities/boss.ts) at about y 272 (34%, its head just below the boss bar), the hero at y 676 (3% above where it was) full size and
// width (dragging is the same). Above y −70 the mapping goes on along its slope (toward the horizon 50 px above the
// row); below the hero it is unchanged.
//
// Each object is drawn as before inside a transform that moves its anchor to the projected point and scales it there
// (atWorld). One camera (core/view.ts): every thing and the effects on it at WORLD (1.45) × the depth's factor, the
// boss by its own size on top (BOSS_LOOK); a distance across the field (an area, a column, a ring, a guide) at the
// depth's factor only (atReach). Nothing is squashed flat: rings and bursts face the camera. Shots turn to the
// way they move on screen. Columns (천마군림 and the like) become beams narrowing into the distance; 무아지경
// streaks out from the vanishing point; a 필살기 rolls a wave forward along the floor. Screen-wide things (banners,
// flashes, the boss's intro, the time-stop tint, shaking) stay as they are.
//
// The default view uses the painted airborne sky (render/sky.ts). The projection below remains
// the combat coordinate plane; there is no visible ground. Top view retains its original scenery.
import { run, runHero } from '../core/run';
import { G } from '../core/context';
import { drawSky } from './sky';

import { on } from '../core/events';
import { H, PLAYER_Y, W, ctx } from '../core/dom';
import { WORLD, perspectiveView } from '../core/view';

export type View = 'top' | 'ref';
// (2026-12-02: the perspective view is the default, the user's call; `#view=top` in the address shows the old top
// view. Which view it is, and the hit sizes that go with it, live in core/view.ts.)
export const view: View = perspectiveView ? 'ref' : 'top';
const ON = view === 'ref';
/** the floor mapping (see above) */
// (2026-12-02, the user: enemies appear and the boss stands at about 17-19% of the screen, the hero 3% off the bottom)
const Y0 = -70,
  TOP = 136,
  PY = 676,
  C = 1.571,
  // size and width shrink alike (docs/perspective-world.md 2장: faces, lanes and hits agree at every depth)
  S0 = 0.5,
  SX0 = 0.5,
  HORIZON = TOP - 50;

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

/** Draws a thing (or an effect on it) anchored at logical (x, y) as before, moved to its projected place and scaled
 *  there: one camera, core/view.ts — the depth's factor times WORLD, times `look` for a thing larger than its own
 *  numbers (the boss: BOSS_LOOK). `turn` rotates it about the anchor (radians, for shots). */
export function atWorld(x: number, y: number, draw: () => void, look = 1, turn = 0) {
  place(x, y, draw, WORLD * look, turn);
}
/** Draws a distance across the field anchored at logical (x, y) — how far an area, a column or a guide reaches — at
 *  the depth's factor only, the same as the positions around it (core/view.ts). */
export function atReach(x: number, y: number, draw: () => void) {
  place(x, y, draw, 1, 0);
}
function place(x: number, y: number, draw: () => void, scale: number, turn: number) {
  if (!perspectiveOn()) return draw();
  const p = project(x, y),
    k = p.s * scale;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (turn) ctx.rotate(turn);
  ctx.scale(k, k);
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
  atWorld(sh.x, sh.y, draw, 1, turn);
}

/** how high a 운석 flies above the floor where enemies appear (screen px); it comes down to the floor at the hero's
 *  line, where it hits */
const AIR = 230;
const liftAt = (y: number) => {
  const u = (y - Y0) / (P - Y0);
  return AIR * Math.min(1, Math.max(0, 1 - u));
};
/** Something falling from the sky (a 운석): lifted above its combat coordinate, turned
 *  to the way it moves on screen; it reaches the hero's flight plane. In the top view it is drawn as before. */
export function atAir(h: { x: number; y: number; vx?: number; vy?: number }, draw: () => void) {
  if (!perspectiveOn()) return draw();
  const p = project(h.x, h.y),
    vx = h.vx ?? 0,
    vy = h.vy ?? 600,
    q = project(h.x + vx * 0.03, h.y + vy * 0.03),
    from = { x: p.x, y: p.y - liftAt(h.y) },
    to = { x: q.x, y: q.y - liftAt(h.y + vy * 0.03) },
    turn = Math.atan2(to.x - from.x, from.y - to.y) - Math.atan2(vx, -vy);
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(turn);
  ctx.scale(p.s * WORLD, p.s * WORLD);
  ctx.translate(-h.x, -h.y);
  draw();
  ctx.restore();
}

/** 엽전 or an item (A, 2026-12-02): it lies on the floor where it fell and comes with the floor (app/loop.ts);
 *  its pop out of the kill is a hop above that spot (`HOP` s, up to `HOP_UP` px), without a ground shadow. As large
 *  as the hero's things. */
const HOP = 0.5,
  HOP_UP = 70;
export function atPickup(pk: { x: number; y: number; life: number }, draw: () => void) {
  if (!perspectiveOn()) return draw();
  const t = (10 - pk.life) / HOP,
    p = project(pk.x, pk.y),
    k = p.s * WORLD,
    lift = t < 1 ? HOP_UP * Math.sin(Math.PI * t) * p.s : 0;
  ctx.save();
  ctx.translate(p.x, p.y - lift);
  ctx.scale(k, k);
  ctx.translate(-pk.x, -pk.y);
  draw();
  ctx.restore();
}

/** Draws the hero (and what stays on it) at its projected place, as a thing (WORLD). */
export function atHero(draw: () => void) {
  atWorld(runHero().x, runHero().y, draw);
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

/** A warning road on the field's plane (the user, 2026-12-03: a red road with a centre line, as before): the band
 *  from logical x0 to x1, from far away to just past the hero's line, filled faintly with solid edges; `centre` adds
 *  a dashed line down its middle, its dashes running toward the hero. */
export function drawRoad(x0: number, x1: number, color: string, alpha: number, centre = true) {
  const a = Math.max(0, Math.min(1, alpha)),
    far = -400,
    near = P + 40;
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = a * 0.38;
  worldVerticalBand(x0, x1, far, near);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.globalAlpha = a * 0.8;
  ctx.lineWidth = 2;
  for (const x of [x0, x1]) {
    const p = project(x, far),
      q = project(x, near);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  }
  if (centre) centreLine((x0 + x1) / 2, '#fff1e0', a);
  ctx.restore();
}
/** a dashed centre line at logical x from far away to the hero's line, its dashes running toward the hero */
export function centreLine(x: number, color: string, alpha: number) {
  const p = project(x, -400),
    q = project(x, P + 40);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.lineWidth = 3;
  ctx.setLineDash([22, 16]);
  ctx.lineDashOffset = -G.time * 140;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(q.x, q.y);
  ctx.stroke();
  ctx.restore();
}

/** Painted airborne scenery in the default view. Top view keeps its original background. */
export function projectBackground() {
  if (!perspectiveOn()) return;
  drawSky(TOP - (PY - TOP) * (SX0 / (1 - SX0)), PY);
  drawSpeedLines(HORIZON);
  drawBlastWave(logicalY(HORIZON + 2));
}

// ---- 무아지경 and the 필살기 on the floor
/** streaks out from the vanishing point of the floor's lines (screen (240, −404)): a few faint ones while running,
 *  many bright fast ones in 무아지경 */
function drawSpeedLines(horizon: number) {
  const hyper = G.mode === 'play' && run().hyper > 0,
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
