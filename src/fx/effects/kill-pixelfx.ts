// 처치를 PixelFX 효과로 (2026-12-07, 사용자: "너무 단조로운데? 퀄리티가 너무 떨어져. Pixelfx에 이런 것 밖에 없디?").
// Plays a PixelFX effect (src/vendor/pixelfx) at the kill, in its own colours, about `size` × the enemy's width,
// redrawn at `fps`. `which` picks the effect from PIXELFX_KILLS; each one is an 안 of this effect
// (presets/kill-pixelfx.json), so the studio shows them side by side and tunes them like any other effect.
import { createFrame, clearFrame, createFx } from '../../vendor/pixelfx/core/index.js';
import { EFFECTS } from '../../vendor/pixelfx/effects.js';
import type { PixelEffectId } from '../../vendor/pixelfx/effects.js';
import type { FxDef } from '../types';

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

export const KILL_PIXELFX: FxDef = {
  id: 'kill-pixelfx',
  title: '처치 (PixelFX)',
  moment: 'kill',
  seeded: true,
  start(at, p) {
    const id = PIXELFX_KILLS[Math.round(p.which)] ?? PIXELFX_KILLS[0],
      mod = EFFECTS[id],
      [w, h] = mod.meta.size,
      [ox, oy] = mod.meta.origin,
      frame = createFrame(w, h),
      fx = createFx(mod, { seed: at.seed, x: ox, y: oy }),
      color = document.createElement('canvas'),
      light = document.createElement('canvas'),
      // logical px per effect pixel: the effect's width becomes `size` × the enemy's
      k = (at.size * p.size) / w,
      step = 1 / p.fps;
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
        return !fx.done() && t < p.maxMs / 1000;
      },
      draw(c) {
        c.imageSmoothingEnabled = false;
        c.drawImage(color, -ox * k, -oy * k, w * k, h * k);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = p.light;
        c.drawImage(light, -ox * k, -oy * k, w * k, h * k);
      },
    };
  },
};
