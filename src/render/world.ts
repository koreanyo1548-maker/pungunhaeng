import { run } from '../core/run';
import type { Footprint } from './fx-state';
import { FX } from './fx-state';
import { atWorld, perspectiveOn } from './perspective';
import { G } from '../core/context';
import { H, W, ctx } from '../core/dom';
import { movementTier } from '../systems/stage-info';
import { gothicWorld, WORLD_OVERLAP } from '../core/slime-battle-art';

export function drawWorld(tier: number, alpha = 1) {
  const im = gothicWorld;
  if (!im) return;
  const h = (W * im.height) / im.width,
    stride = h * (1 - WORLD_OVERLAP),
    y = (G.scroll * 0.86) % stride;
  ctx.save();
  ctx.globalAlpha = alpha;
  // All movement tiers use the approved gothic plate, with a soft upright overlap.
  for (let i = -1; i <= 1; i++) {
    ctx.drawImage(im, 0, y + i * stride, W, h);
  }
  ctx.restore();
}
export function background() {
  // (the perspective view draws its own sky and floor over the whole screen: render/perspective.ts)
  if (perspectiveOn()) return;
  const tier = G.state && G.mode !== 'title' ? movementTier() : 0;
  ctx.fillStyle = '#292735';
  ctx.fillRect(0, 0, W, H);
  drawWorld(tier);
  ctx.fillStyle = tier === 0 ? '#1915230a' : tier === 1 ? '#23203912' : '#221b3e18';
  ctx.fillRect(0, 0, W, H);
  const edge = ctx.createLinearGradient(0, 0, W, 0);
  edge.addColorStop(0, '#082e3a44');
  edge.addColorStop(0.18, '#082e3a00');
  edge.addColorStop(0.82, '#082e3a00');
  edge.addColorStop(1, '#082e3a44');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);
  if (tier > 0) {
    ctx.save();
    ctx.globalAlpha = 0.09;
    for (let i = 0; i < 5; i++) {
      const y = ((G.scroll * 0.34 + i * 211) % 1000) - 90;
      ctx.fillStyle = '#effff4';
      ctx.beginPath();
      ctx.ellipse((i * 137) % 480, y, 160, 26, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  const hyper = G.mode === 'play' && run().hyper > 0;
  ctx.strokeStyle = hyper ? '#d6ffeaaa' : tier === 0 ? '#efdcab30' : '#e5fff52d';
  ctx.lineWidth = hyper ? 2 : 1;
  for (let i = 0; i < (hyper ? 28 : 9); i++) {
    const x = (i * 131.7 + 18) % W,
      y = (G.scroll * (hyper ? 1.6 : 0.75) + i * 137.1) % H,
      len = hyper ? 95 : 18;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 6, y + len / 2, x, y + len);
    ctx.stroke();
  }
}
export function drawFootprints() {
  if (perspectiveOn()) return;
  for (const f of FX.footprints) atWorld(f.x, f.y, () => drawFootprint(f));
}
function drawFootprint(f: Footprint) {
  {
    ctx.save();
    ctx.globalAlpha = (f.life / f.total) * 0.3;
    ctx.fillStyle = f.tier ? '#305656' : '#655137';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, f.tier ? 37 : 4, f.tier ? 12 : 8, 0, 0, Math.PI * 2);
    ctx.fill();
    if (f.tier) {
      ctx.strokeStyle = '#dcf1c9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, 40, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
