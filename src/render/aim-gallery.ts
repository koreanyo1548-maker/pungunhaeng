// 조준전 달빛 회랑 (2026-12-12 사용자: "배치로 되는 데까지 해봐"): a stone bridge the hero flies along, built in the
// 조준전's own world (systems/aim.ts aimProject) so that it stands up: the deck is one floor, the pillars stand on it,
// the parapet runs from pillar to pillar, the torches hang on the pillars, the bridge ends at the castle. The middle
// of the sky stays open, where the bat formations come from. Codex's layers (core/gallery-art.ts); drawing only.
import { G } from '../core/context';
import { H, W, ctx, reduced } from '../core/dom';
import { galleryArt as art } from '../core/gallery-art';
import type { Pic } from '../core/image';
import type { AimState } from '../core/state-types';
import { AIM } from '../data/modes';
import { aimProject } from '../systems/aim';

/** world units (a bat's span is about 1, the hero about 1.2 wide). The camera stands 1.2 over the hero's feet line. */
export const GALLERY = {
  /** half the bridge's width, to the parapet's inner face */
  half: 2.4,
  /** the deck's height: under the hero, who floats over it */
  deck: -1,
  /** the parapet's height, and how long its picture is along the bridge (one picture, 5 arches) */
  rail: 0.9,
  railTile: 2.7,
  /** pillars: one every two parapet pictures, this wide (the height follows the picture). They stand on the deck
   *  inside the parapet, their base's outer edge on its inner face (the base is 0.8 of the picture's width) */
  every: 5.4,
  pillarW: 1.1,
  pillarIn: 0.4,
  /** the bridge ends here, at the castle */
  far: 80,
  /** the castle beyond the end: how wide, and how far down its picture its ground is (where the bridge meets it) */
  castleW: 16,
  castleGround: 0.62,
  /** on each pillar's face (toward the hero): a torch on its shaft, and a banner above it on every other pillar;
   *  sizes and heights over the deck */
  torchW: 0.3,
  torchAt: 1.5,
  bannerW: 0.62,
  bannerTop: 3.1,
  glowSize: 1.5,
};
const CAM = AIM.camera;

const mod = (n: number, m: number) => ((n % m) + m) % m;
/** a picture standing up in the world: its bottom middle at (x, h, z), `w` wide */
function stand(im: Pic, x: number, h: number, z: number, w: number, alpha = 1) {
  const p = aimProject(x, h, z),
    dw = w * p.s,
    dh = (dw * im.height) / im.width;
  ctx.globalAlpha = alpha;
  ctx.drawImage(im, p.x - dw / 2, p.y - dh, dw, dh);
  ctx.globalAlpha = 1;
}

/** the castle at the end and the mist where the bridge meets it */
function drawEnd() {
  const { castle, mist } = art,
    end = aimProject(0, GALLERY.deck, GALLERY.far);
  if (castle) {
    const w = GALLERY.castleW * (CAM.f / (GALLERY.far + 6)),
      h = (w * castle.height) / castle.width;
    ctx.drawImage(castle, W / 2 - w / 2, end.y - h * GALLERY.castleGround, w, h);
  }
  if (mist) {
    const w = GALLERY.half * 6 * end.s,
      h = (w * mist.height) / mist.width;
    ctx.globalAlpha = 0.75;
    ctx.drawImage(mist, W / 2 - w / 2, end.y - h * 0.55, w, h);
    ctx.globalAlpha = 1;
  }
}

/** the deck, a line of the screen at a time (each line is one depth) */
function drawDeck(t: number) {
  const im = art.floor;
  if (!im) return;
  const drop = CAM.height - GALLERY.deck,
    top = Math.ceil(CAM.horizon + (drop * CAM.f) / GALLERY.far),
    tile = GALLERY.half * 2;
  for (let y = top; y < H; y += 2) {
    const z = (drop * CAM.f) / (y + 1 - CAM.horizon),
      half = (GALLERY.half * CAM.f) / z,
      row = mod((z + t) / tile, 1) * im.height;
    ctx.drawImage(im, 0, Math.min(im.height - 1, row), im.width, 1, W / 2 - half, y, half * 2, 2.5);
  }
}

interface Piece {
  z: number;
  draw: () => void;
}
/** the parapets (a column of the screen at a time), the pillars and what hangs on them, far first */
function drawSides(t: number) {
  const { wall, pillar, torch, banner, glow } = art,
    pieces: Piece[] = [],
    g = GALLERY;
  if (wall) {
    const near = W / 2,
      farOff = (g.half * CAM.f) / g.far;
    for (let off = near; off > farOff; off -= 2) {
      const z = (g.half * CAM.f) / off,
        top = aimProject(0, g.deck + g.rail, z).y,
        bottom = aimProject(0, g.deck, z).y,
        sx = mod((z + t) / g.railTile, 1) * (wall.width - 1);
      for (const side of [-1, 1])
        pieces.push({
          z,
          draw: () =>
            ctx.drawImage(wall, sx, 0, 1, wall.height, W / 2 + side * off - (side < 0 ? 2 : 0), top, 2.5, bottom - top),
        });
    }
  }
  if (pillar) {
    const shift = mod(t, g.every);
    for (let k = 1; k * g.every - shift < g.far; k++) {
      const zc = k * g.every - shift,
        z = zc - g.pillarW / 2,
        fade = Math.min(1, (g.far - zc) / 12);
      if (z < 0.6) continue;
      const n = Math.floor((t + zc) / g.every);
      for (const side of [-1, 1]) {
        const x = side * (g.half - g.pillarW * g.pillarIn);
        pieces.push({
          z,
          draw: () => {
            stand(pillar, x, g.deck, z, g.pillarW, fade);
            if (banner && n % 2 === 0)
              stand(
                banner,
                x,
                g.deck + g.bannerTop - (g.bannerW * banner.height) / banner.width,
                z - 0.01,
                g.bannerW,
                fade,
              );
            if (torch) {
              stand(torch, x, g.deck + g.torchAt, z - 0.02, g.torchW, fade);
              if (glow) {
                const flame = aimProject(x, g.deck + g.torchAt + g.torchW * 2.1, z - 0.02),
                  r = g.glowSize * flame.s,
                  flicker = reduced ? 1 : 0.85 + 0.15 * Math.sin(G.time * 9 + n * 1.7 + side);
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = 0.6 * flicker * fade;
                ctx.drawImage(glow, flame.x - r / 2, flame.y - r / 2, r, r);
                ctx.restore();
              }
            }
          },
        });
      }
    }
  }
  pieces.sort((p, q) => q.z - p.z);
  for (const p of pieces) p.draw();
}

/** the bridge, over the sky and the cloud sea and under everything in the air */
export function drawGallery(a: AimState) {
  if (!art.floor) return;
  const t = a.travel;
  drawEnd();
  drawDeck(t);
  drawSides(t);
  // the far end fades into the evening haze
  const haze = ctx.createLinearGradient(0, CAM.horizon - 20, 0, CAM.horizon + 90);
  haze.addColorStop(0, 'rgba(120,108,200,0)');
  haze.addColorStop(0.25, 'rgba(120,108,200,.45)');
  haze.addColorStop(1, 'rgba(120,108,200,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, CAM.horizon - 20, W, 110);
}
