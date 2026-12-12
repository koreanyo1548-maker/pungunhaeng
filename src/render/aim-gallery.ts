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
  /** half the bridge's width, to the parapet's inner face: wide, so that the deck fills the screen's foot and the
   *  pillars stand at its sides, outside the bats' way (2026-12-12 사용자: "기둥 좌우를 더 넓혀서 바닥 부분을 끝까지";
   *  a formation keeps within about ±6) */
  half: 6,
  /** the deck's picture: how wide and long one picture is on the bridge (its stones keep their size on a wide deck:
   *  the middle, without the gold edge bands, repeats across, the bands stay at the two edges) */
  floorTile: 4.8,
  /** the deck's height: under the hero, who floats over it */
  deck: -1,
  /** the parapet's height, and how long its picture is along the bridge (one picture, 5 arches) */
  rail: 1,
  railTile: 3,
  /** the side walls (2026-12-12 사용자: "기둥있으니까 이제 벽에 레이어를 좀 걸까?"): an arcade of Codex's arch on the
   *  parapet's line, standing on the deck, `arches` to a bay between two pillars (its height follows the picture);
   *  the parapet runs between its posts. The bats keep inside it (AIM.lane) */
  arches: 2,
  /** pillars: one every three parapet pictures, this wide (the height follows the picture). They stand on the deck
   *  inside the parapet, their base's outer edge on its inner face (the base is 0.8 of the picture's width) */
  every: 9,
  pillarW: 2,
  pillarIn: 0.4,
  /** the bridge ends here, at the castle */
  far: 80,
  /** the castle beyond the end: how wide, and how far down its picture its ground is (where the bridge meets it) */
  castleW: 22,
  castleGround: 0.62,
  /** on each pillar's face (toward the hero): a torch on its shaft, and a banner above it on every other pillar;
   *  sizes and heights over the deck */
  torchW: 0.55,
  torchAt: 2.6,
  bannerW: 1.1,
  bannerTop: 5.6,
  glowSize: 2.6,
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
    const w = 30 * end.s,
      h = (w * mist.height) / mist.width;
    ctx.globalAlpha = 0.75;
    ctx.drawImage(mist, W / 2 - w / 2, end.y - h * 0.55, w, h);
    ctx.globalAlpha = 1;
  }
}

/** the whole deck's width in one picture, one floor picture long: its two halves at the edges (with their gold
 *  bands), its middle (between the bands) repeated between them; made once */
let deckPic: HTMLCanvasElement | undefined;
function deckPicture(im: Pic) {
  if (deckPic) return deckPic;
  const g = GALLERY,
    perUnit = im.width / g.floorTile,
    c = document.createElement('canvas');
  c.width = Math.round(g.half * 2 * perUnit);
  c.height = im.height;
  const cc = c.getContext('2d') as CanvasRenderingContext2D,
    edge = im.width / 2,
    // the plain middle: 20%–80% of the picture
    mid0 = im.width * 0.2,
    midW = im.width * 0.6;
  for (let x = edge; x < c.width - edge; x += midW) cc.drawImage(im, mid0, 0, midW, im.height, x, 0, midW, im.height);
  cc.drawImage(im, 0, 0, edge, im.height, 0, 0, edge, im.height);
  cc.drawImage(im, edge, 0, edge, im.height, c.width - edge, 0, edge, im.height);
  deckPic = c;
  return c;
}

/** the deck, a line of the screen at a time (each line is one depth) */
function drawDeck(t: number) {
  if (!art.floor) return;
  const im = deckPicture(art.floor),
    drop = CAM.height - GALLERY.deck,
    top = Math.ceil(CAM.horizon + (drop * CAM.f) / GALLERY.far);
  for (let y = top; y < H; y += 2) {
    const z = (drop * CAM.f) / (y + 1 - CAM.horizon),
      half = (GALLERY.half * CAM.f) / z,
      row = mod((z + t) / GALLERY.floorTile, 1) * im.height;
    // (only the part on the screen is drawn: a near line of a wide deck is many screens wide)
    const left = W / 2 - half,
      k = im.width / (half * 2),
      sx0 = Math.max(0, -left * k),
      sx1 = Math.min(im.width, (W - left) * k);
    ctx.drawImage(im, sx0, Math.min(im.height - 1, row), sx1 - sx0, 1, left + sx0 / k, y, (sx1 - sx0) / k, 2.5);
  }
}

interface Piece {
  z: number;
  draw: () => void;
}
/** the parapets and the arcade over them (a column of the screen at a time), the pillars and what hangs on them,
 *  far first */
function drawSides(t: number) {
  const { wall, pillar, torch, banner, glow, arch } = art,
    pieces: Piece[] = [],
    g = GALLERY,
    span = g.every / g.arches,
    archH = arch ? (span * arch.height) / arch.width : 0;
  if (wall) {
    const near = W / 2,
      farOff = (g.half * CAM.f) / g.far;
    for (let off = near; off > farOff; off -= 2) {
      const z = (g.half * CAM.f) / off,
        bottom = aimProject(0, g.deck, z).y,
        top = aimProject(0, g.deck + g.rail, z).y,
        sx = mod((z + t) / g.railTile, 1) * (wall.width - 1),
        fade = Math.min(1, (g.far - z) / 12);
      // the arch: the column covers this much of its picture (near, many of its pixels; all of them are drawn
      // squeezed, so that its gold tracery does not shimmer); its posts meet the pillars (at z + t = k·every)
      let ax = 0,
        aw = 0,
        archTop = 0;
      if (arch) {
        const step = (g.half * CAM.f) / (off - 2) - z;
        ax = mod((z + t) / span, 1) * arch.width;
        aw = Math.max(1, Math.min(arch.width - ax, (step / span) * arch.width));
        archTop = aimProject(0, g.deck + archH, z).y;
      }
      for (const side of [-1, 1]) {
        const x = W / 2 + side * off - (side < 0 ? 2 : 0);
        pieces.push({
          z,
          draw: () => {
            ctx.drawImage(wall, sx, 0, 1, wall.height, x, top, 2.5, bottom - top);
            if (!arch) return;
            ctx.globalAlpha = fade;
            ctx.drawImage(arch, ax, 0, aw, arch.height, x, archTop, 2.5, bottom - archTop);
            ctx.globalAlpha = 1;
          },
        });
      }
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
