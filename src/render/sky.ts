import { skyBackdrop, skyClouds } from '../core/sky-art';
import { G } from '../core/context';
import { H, W, ctx, reduced } from '../core/dom';

/** Distant moon/castle stay still. Only edge clouds approach; no floor or lane texture. */
export function drawSky() {
  ctx.save();
  ctx.fillStyle = '#514a80';
  ctx.fillRect(0, 0, W, H);
  if (skyBackdrop) ctx.drawImage(skyBackdrop, 0, 0, W, H);
  // Deterministic visual motion follows the existing scroll; never consumes gameplay RNG.
  const travel = reduced ? 0 : G.scroll * 0.00012;
  for (let i = 0; i < 6; i++) {
    const cloud = skyClouds[i % 2];
    if (!cloud) continue;
    const t = (travel + i / 6) % 1,
      side = i % 2 ? 1 : -1,
      size = 110 + t * 230,
      x = W / 2 + side * (W * 0.48 + t * 120),
      y = 210 + t * 740;
    // Fade at both ends of the loop, keep the central combat corridor unobscured.
    ctx.globalAlpha = 0.3 * Math.sin(Math.PI * t) ** 2;
    ctx.drawImage(cloud, x - size / 2, y - size / 2, size, size);
  }
  ctx.restore();
}
