// How an enemy carrying a 권능 결정체 is told apart (systems/crystal.ts): a pulsing violet glow behind it and a
// spinning crystal above it. Drawn in code until Codex's art comes (docs/codex-art-handoff.md 9장). Display only.
import { G } from '../core/context';
import { ctx, reduced } from '../core/dom';
import { CRYSTAL_COLOR } from '../systems/crystal';

/** the glow behind the enemy */
export function drawCrystalAura(e) {
  const pulse = reduced ? 0.6 : 0.6 + Math.sin(G.time * 6 + e.x) * 0.2,
    r = e.size * 0.62;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(e.x, e.y, r * 0.2, e.x, e.y, r);
  g.addColorStop(0, `rgba(201,182,255,${0.55 * pulse})`);
  g.addColorStop(1, 'rgba(201,182,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = CRYSTAL_COLOR;
  ctx.globalAlpha = 0.85 * pulse;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(e.x, e.y, r * 0.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
/** the crystal above the enemy: a diamond that turns and bobs */
export function drawCrystalMark(e) {
  const t = reduced ? 0 : G.time,
    x = e.x,
    y = e.y - e.size * 0.55 - 10 + Math.sin(t * 4) * 3,
    w = 9 * Math.max(0.35, Math.abs(Math.cos(t * 3))),
    h = 13;
  ctx.save();
  ctx.fillStyle = '#efe6ff';
  ctx.strokeStyle = '#7b5cff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x - w, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
