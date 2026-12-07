// `#hitbox` in the address (with or without #debug): the hit sizes the game uses, drawn where they are. They come
// from the same numbers the game checks, so what is drawn is what is hit. Display only.
//   - the perspective view (systems/plane.ts): each face as a bar across it at its depth — red its body (touching
//     hurts), dashed yellow out to its edge — the hero's body in green and its picture dashed yellow (a 스침 when the yellows meet), and the hero's face slab (two lines):
//     only while a face is inside the slab does it touch or brush the hero;
//   - the top view: the old boxes around each thing (red touching, dashed yellow 스침), green the hero's point;
//   - both: how close the hero takes 엽전 (gold ring) and items (sky blue), the 자석's pull dashed gold.
import { runHero } from '../core/run';
import { G } from '../core/context';
import { PLAYER_Y, ctx } from '../core/dom';
import { TUNE } from '../data/tune';
import { bossR, enemyR, heroR } from '../core/view';
import { grazeReach, magnetReach } from '../systems/hero-effects';
import { PICKUP_REACH } from '../data/pickups';
import { HERO_BODY, HERO_OUTLINE, SLAB, enemyFace, hazardFace, planeRules } from '../systems/plane';
import { project } from './perspective';

const ON = typeof location !== 'undefined' && /[#&]hitbox\b/.test(location.hash);

function poly(points: [number, number][], color: string, dash = false, close = true) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  if (dash) ctx.setLineDash([6, 4]);
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    const q = project(x, y);
    if (i) ctx.lineTo(q.x, q.y);
    else ctx.moveTo(q.x, q.y);
  });
  if (close) ctx.closePath();
  ctx.stroke();
  ctx.restore();
}
const box = (x: number, y: number, hw: number, hh: number, color: string, dash = false) =>
  poly(
    [
      [x - hw, y - hh],
      [x + hw, y - hh],
      [x + hw, y + hh],
      [x - hw, y + hh],
    ],
    color,
    dash,
  );
const ring = (x: number, y: number, r: number, color: string, dash = false) =>
  poly(
    Array.from({ length: 24 }, (_, i): [number, number] => [
      x + Math.cos((i / 24) * Math.PI * 2) * r,
      y + Math.sin((i / 24) * Math.PI * 2) * r,
    ]),
    color,
    dash,
  );
/** a face's bar at its depth: body in red, edge in dashed yellow */
function bar(x: number, y: number, body: number, edge: number) {
  const thick = 5;
  box(x, y, edge, thick, '#ffe14d', true);
  box(x, y, body, thick, '#ff3355');
}

/** how close the hero takes a pickup (systems/pickup-motion.ts, the distance from its centre on the field): 엽전 in
 *  gold, items in sky blue, and the 자석's pull (when it is on) dashed gold */
function pickupReach() {
  const { x, y } = runHero();
  ring(x, y, heroR(PICKUP_REACH.coin), '#ffc83d');
  ring(x, y, heroR(PICKUP_REACH.item), '#5fd0ff');
  const m = magnetReach();
  if (m > 0) ring(x, y, m, '#ffc83d', true);
}
export function drawHitboxes() {
  if (!ON || !G.state || !G.player) return;
  if (planeRules) {
    // the hero's face slab across the field, and the hero's body
    for (const dy of [-SLAB, SLAB])
      poly(
        [
          [-200, PLAYER_Y + dy],
          [680, PLAYER_Y + dy],
        ],
        '#6fe3ff',
        true,
        false,
      );
    // a 스침 when a thing's dashed outline reaches the hero's (its picture)
    box(runHero().x, runHero().y, HERO_OUTLINE * grazeReach(), 8, '#ffe14d', true);
    box(runHero().x, runHero().y, HERO_BODY, 8, '#3dff7a');
    pickupReach();
    for (const e of G.enemies) {
      if (e.dead) continue;
      const f = enemyFace(e);
      bar(e.x, e.y, f.body, f.edge);
    }
    for (const h of G.hazards) {
      if (h.dead || h.warn > 0) continue;
      const f = hazardFace(h);
      bar(h.x, h.y, f.body, f.edge);
    }
    return;
  }
  const graze = heroR(TUNE.grazeRadius * grazeReach());
  ring(runHero().x, runHero().y, heroR(10), '#3dff7a');
  pickupReach();
  for (const e of G.enemies) {
    if (e.dead) continue;
    const r = enemyR(e);
    box(e.x, e.y, r + heroR(10), r + heroR(12), '#ff3355');
    if (!e.boss) box(e.x, e.y, r + heroR(10) + graze * 1.15, r + heroR(12), '#ffe14d', true);
    if (e.boss) ring(e.x, e.y, bossR(58), '#ff3355', true);
  }
  for (const h of G.hazards) {
    if (h.dead || h.warn > 0) continue;
    ring(h.x, h.y, h.r + heroR(10), '#ff3355');
    ring(h.x, h.y, h.r + heroR(10) + graze, '#ffe14d', true);
  }
  for (const s of G.shots) if (s.w) box(s.x, s.y, heroR(s.w), 6, '#4dc3ff');
}
