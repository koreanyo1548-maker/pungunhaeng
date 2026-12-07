// 처치를 PixelFX 효과로 (2026-12-07, 사용자: "너무 단조로운데? 퀄리티가 너무 떨어져. Pixelfx에 이런 것 밖에 없디?").
// Plays a PixelFX effect (src/vendor/pixelfx) at the kill, in its own colours, about `size` × the enemy's width,
// redrawn at `fps`, fading out over its last quarter second. `which` picks the effect from PIXELFX_KILLS; each one is an 안 of this effect
// (presets/kill-pixelfx.json), so the studio shows them side by side and tunes them like any other effect.
import { createFrame, clearFrame, createFx } from '../../vendor/pixelfx/core/index.js';
import { EFFECTS } from '../../vendor/pixelfx/effects.js';
import type { PixelEffectId, PixelEffectModule } from '../../vendor/pixelfx/effects.js';
import type { FxAt, FxDef, FxInstance, FxParams } from '../types';

/** the effects `which` picks from (0: the kill effect before the studio) */
export const PIXELFX_KILLS: PixelEffectId[] = [
  'impacts/crit-hit',
  'explosions/small-explosion',
  'explosions/cartoon-pow',
  'spawn/poof',
  'impacts/blunt-hit',
  'explosions/implosion',
  'shadow/dark-explosion',
  'explosions/plasma-explosion',
  'arcane/mana-burst',
];

/** plays a PixelFX module at the kill: its width `p.size` × the enemy's, redrawn at `p.fps`, fading out over its
 *  last `FADE` seconds before `p.maxMs` (so nothing it still draws vanishes at once); `opts` go to the module */
export function playPixel(
  mod: PixelEffectModule,
  at: FxAt,
  p: FxParams,
  opts: Record<string, unknown> = {},
): FxInstance {
  const [w, h] = mod.meta.size,
    [ox, oy] = mod.meta.origin,
    frame = createFrame(w, h),
    fx = createFx(mod, { ...opts, seed: at.seed, x: ox, y: oy }),
    color = document.createElement('canvas'),
    light = document.createElement('canvas'),
    // logical px per effect pixel: the effect's width becomes `size` × the enemy's
    k = (at.size * p.size) / w,
    step = 1 / p.fps,
    end = p.maxMs / 1000;
  color.width = light.width = w;
  color.height = light.height = h;
  const cg = color.getContext('2d') as CanvasRenderingContext2D,
    lg = light.getContext('2d') as CanvasRenderingContext2D,
    colorImg = new ImageData(new Uint8ClampedArray(frame.color.buffer), w, h),
    lightImg = new ImageData(new Uint8ClampedArray(frame.light.buffer), w, h);
  let since = step,
    t = 0;
  const raster = () => {
    clearFrame(frame);
    fx.draw(frame, 'back');
    fx.draw(frame, 'front');
    cg.putImageData(colorImg, 0, 0);
    lg.putImageData(lightImg, 0, 0);
  };
  return {
    x: at.x,
    y: at.y,
    update(dt) {
      fx.update(dt);
      t += dt;
      since += dt;
      if (since >= step - 1e-6) {
        raster();
        since = 0;
      }
      return !fx.done() && t < end;
    },
    draw(c) {
      const fade = Math.min(1, (end - t) / FADE);
      c.imageSmoothingEnabled = false;
      c.globalAlpha = fade;
      c.drawImage(color, -ox * k, -oy * k, w * k, h * k);
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = p.light * fade;
      c.drawImage(light, -ox * k, -oy * k, w * k, h * k);
    },
  };
}
const FADE = 0.25;

export const KILL_PIXELFX: FxDef = {
  id: 'kill-pixelfx',
  title: '처치 (PixelFX)',
  moment: 'kill',
  seeded: true,
  start: (at, p) => playPixel(EFFECTS[PIXELFX_KILLS[Math.round(p.which)] ?? PIXELFX_KILLS[0]], at, p),
};
