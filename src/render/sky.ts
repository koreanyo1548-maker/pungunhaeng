import { skyBackdrop, skyScenery } from '../core/sky-art';
import { G } from '../core/context';
import { H, W, ctx, reduced } from '../core/dom';

type Scenery = {
  art: number;
  side: number;
  offset: number;
  size: number;
  alpha: number;
  speed: number;
  phase: number;
  far: number;
  near: number;
  z: number;
};

// Fixed visual tracks, independent of gameplay RNG. Reuse the list when sorting.
const scenery: Scenery[] = [];
function track(
  art: number,
  side: number,
  offset: number,
  size: number,
  alpha: number,
  speed: number,
  phase: number,
  far = 1900,
  near = 420,
) {
  scenery.push({ art, side, offset, size, alpha, speed, phase, far, near, z: far });
}
// A distant landmark takes minutes to pass; ruins appear only along the flanks.
track(0, 1, 285, 420, 0.72, 0.12, 0.84, 4500, 650);
track(1, -1, 370, 250, 0.65, 0.45, 0.63, 3000);
track(2, 1, 390, 280, 0.65, 0.45, 0.15, 3000);
// Wispy distant banks, substantial middle clouds and fast near clouds overlap.
for (let i = 0; i < 4; i++) track(4 + (i % 2), i % 2 ? 1 : -1, 370, 620, 0.28, 0.3, i / 4 + 0.08);
for (let i = 0; i < 6; i++) track(3 + (i % 2), i % 2 ? -1 : 1, 350 + (i % 3) * 25, 520, 0.7, 0.62, i / 6 + 0.04);
for (let i = 0; i < 4; i++) track(3 + (i % 2), i % 2 ? 1 : -1, 455, 690, 0.86, 1, i / 4 + 0.16);
track(5, -1, 480, 850, 0.25, 1.2, 0.32);
track(5, 1, 480, 850, 0.25, 1.2, 0.81);

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

/** Airborne belts share the combat camera's vanishing point, with no visible floor.
 * Linear travel in depth becomes accelerating downward/outward movement on screen.
 * Everything stays behind combat, including the nearest edge mist. */
export function drawSky(vanishingY: number, nearY: number) {
  ctx.save();
  ctx.fillStyle = '#403b70';
  ctx.fillRect(0, 0, W, H);
  if (skyBackdrop) ctx.drawImage(skyBackdrop, 0, 0, W, H);
  const travel = reduced ? 0 : G.scroll;
  for (const item of scenery) {
    const length = item.far - item.near;
    item.z = item.far - ((travel * item.speed + item.phase * length) % length);
  }
  scenery.sort((a, b) => b.z - a.z);
  for (const item of scenery) {
    const sprite = skyScenery[item.art];
    if (!sprite) continue;
    const scale = 650 / item.z,
      size = item.size * scale,
      x = W / 2 + item.side * item.offset * scale,
      y = vanishingY + (nearY - vanishingY) * scale;
    if (x + size / 2 < 0 || x - size / 2 > W || y + size / 2 < 0 || y - size / 2 > H) continue;
    // Both loop endpoints are invisible; fade-in also supplies atmospheric depth.
    ctx.globalAlpha = item.alpha * smooth((item.far - item.z) / 350) * smooth((item.z - item.near) / 180);
    ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  }
  ctx.restore();
}
