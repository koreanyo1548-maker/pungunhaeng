// 처치를 PixelFX 효과로 (2026-12-07, 사용자: "너무 단조로운데? 퀄리티가 너무 떨어져. Pixelfx에 이런 것 밖에 없디?").
// Plays a PixelFX effect (src/vendor/pixelfx) at the kill, in its own colours, about `size` × the enemy's width,
// redrawn at `fps`, fading out over its last quarter second. `which` picks the effect from PIXELFX_KILLS; each one is an 안 of this effect
// (presets/kill-pixelfx.json), so the studio shows them side by side and tunes them like any other effect.
import { createFrame, clearFrame, createFx } from '../../vendor/pixelfx/core/index.js';
import type { PixelFrame } from '../../vendor/pixelfx/core/index.js';
import { G } from '../../core/context';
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
  const [mw, mh] = mod.meta.size,
    // `frame` (effect pixels, 0 for the module's own size): a square drawn around the origin instead, for an effect
    // that keeps near its middle; fewer pixels to clear and copy every redraw (what a crowd of kills costs)
    w = p.frame || mw,
    h = p.frame || mh,
    [ox, oy] = p.frame ? [w / 2, h / 2] : mod.meta.origin,
    s = surface(w, h),
    fx = createFx(mod, { ...opts, seed: at.seed, x: ox, y: oy }),
    // logical px per effect pixel: the module's width becomes `size` × the enemy's
    k = (at.size * p.size) / mw,
    step = 1 / p.fps,
    end = p.maxMs / 1000;
  let since = step,
    t = 0,
    live = true,
    shown = false;
  const raster = () => {
    clearFrame(s.frame);
    fx.draw(s.frame, 'back');
    fx.draw(s.frame, 'front');
    s.cg.putImageData(s.colorImg, 0, 0);
    s.lg.putImageData(s.lightImg, 0, 0);
  };
  return {
    x: at.x,
    y: at.y,
    update(dt) {
      fx.update(dt);
      t += dt;
      since += dt;
      // a new one always shows at once; the others share RASTERS_PER_FRAME and keep their last picture a little
      // longer when many are due (a crowd of kills lowers their frame rate, not the game's)
      if (since >= step - 1e-6 && (!shown || takeRaster())) {
        raster();
        since = 0;
        shown = true;
      }
      if (live && (fx.done() || t >= end)) {
        live = false;
        release(s);
      }
      return live;
    },
    draw(c) {
      const fade = Math.min(1, (end - t) / FADE);
      c.imageSmoothingEnabled = false;
      c.globalAlpha = fade;
      c.drawImage(s.color, -ox * k, -oy * k, w * k, h * k);
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = p.light * fade;
      c.drawImage(s.light, -ox * k, -oy * k, w * k, h * k);
    },
  };
}

/** an effect's pixels and the canvases they are shown through, kept for the next effect of the same size once one
 *  ends (render/pfx.ts does the same) */
type Surface = {
  frame: PixelFrame;
  colorImg: ImageData;
  lightImg: ImageData;
  color: HTMLCanvasElement;
  light: HTMLCanvasElement;
  cg: CanvasRenderingContext2D;
  lg: CanvasRenderingContext2D;
};
const pool = new Map<string, Surface[]>();
function surface(w: number, h: number): Surface {
  const kept = pool.get(w + 'x' + h)?.pop();
  if (kept) return kept;
  const frame = createFrame(w, h),
    color = document.createElement('canvas'),
    light = document.createElement('canvas');
  color.width = light.width = w;
  color.height = light.height = h;
  return {
    frame,
    colorImg: new ImageData(new Uint8ClampedArray(frame.color.buffer), w, h),
    lightImg: new ImageData(new Uint8ClampedArray(frame.light.buffer), w, h),
    color,
    light,
    cg: color.getContext('2d') as CanvasRenderingContext2D,
    lg: light.getContext('2d') as CanvasRenderingContext2D,
  };
}
function release(s: Surface) {
  const key = s.frame.w + 'x' + s.frame.h;
  if (!pool.has(key)) pool.set(key, []);
  pool.get(key)!.push(s);
}
const FADE = 0.25;
/** redraws of PixelFX kills a game frame may take (each clears and copies its frame of pixels) */
const RASTERS_PER_FRAME = 3;
let frameKey = -1,
  rastered = 0;
function takeRaster() {
  if (G.time !== frameKey) {
    frameKey = G.time;
    rastered = 0;
  }
  return rastered++ < RASTERS_PER_FRAME;
}

export const KILL_PIXELFX: FxDef = {
  id: 'kill-pixelfx',
  title: '처치 (PixelFX)',
  moment: 'kill',
  seeded: true,
  start: (at, p) => playPixel(EFFECTS[PIXELFX_KILLS[Math.round(p.which)] ?? PIXELFX_KILLS[0]], at, p),
};
