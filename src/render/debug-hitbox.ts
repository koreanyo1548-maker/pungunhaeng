// `#hitbox` in the address (with or without #debug): the hit sizes the game uses, drawn over the field where they are
// (projected in the perspective view): red where touching hurts, dashed yellow where it counts as 스침, green the hero's
// own point, blue each shot's reach. They come from the same numbers the game checks (core/view.ts, systems/loop.ts),
// so what is drawn is what is hit. Display only.
import { G } from '../core/context';
import { ctx } from '../core/dom';
import { TUNE } from '../data/tune';
import { bossR, enemyR, heroR } from '../core/view';
import { grazeReach } from '../systems/hero-effects';
import { project } from './perspective';

const ON = typeof location !== 'undefined' && /[#&]hitbox\b/.test(location.hash);

function poly(points: [number, number][], color: string, dash = false) {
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
  ctx.closePath();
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

export function drawHitboxes() {
  if (!ON || !G.state || !G.player) return;
  const graze = heroR(TUNE.grazeRadius * grazeReach());
  ring(G.player.x, G.player.y, heroR(10), '#3dff7a');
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
