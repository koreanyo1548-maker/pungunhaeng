// 조준전 달빛 회랑 (Codex's open gallery layers, art/originals/aim-gallery): the bridge the 조준전 hero flies along.
// Drawn by render/aim-gallery.ts.
import floorUrl from '../assets/images/aim-gallery/floor.webp';
import wallUrl from '../assets/images/aim-gallery/wall.webp';
import pillarUrl from '../assets/images/aim-gallery/pillar.webp';
import torchUrl from '../assets/images/aim-gallery/torch.webp';
import bannerUrl from '../assets/images/aim-gallery/banner.webp';
import castleUrl from '../assets/images/aim-gallery/castle.webp';
import glowUrl from '../assets/images/aim-gallery/glow.webp';
import mistUrl from '../assets/images/aim-gallery/mist.webp';
import archUrl from '../assets/images/aim-gallery/arch.webp';
import { loadImage, type Pic } from './image';

export const galleryArt: {
  floor?: Pic;
  wall?: Pic;
  pillar?: Pic;
  torch?: Pic;
  banner?: Pic;
  castle?: Pic;
  glow?: Pic;
  mist?: Pic;
  arch?: Pic;
} = {};

/** the banner in night blue: its crimson cloth would read like the red bats (the hue turned, the gold kept) */
function nightBanner(im: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height),
    p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i],
      gr = p[i + 1],
      b = p[i + 2];
    // red cloth (red well above green and blue) → the same lightness in deep blue; gold (red ≈ green) stays
    if (r > gr * 1.45 && r > b * 1.2) {
      const v = (r + gr + b) / 3;
      p[i] = v * 0.45;
      p[i + 1] = v * 0.55;
      p[i + 2] = Math.min(255, v * 1.5 + 20);
    }
  }
  g.putImageData(d, 0, 0);
  return c;
}

export async function loadGalleryArt() {
  const [floor, wall, pillar, torch, banner, castle, glow, mist, arch] = await Promise.all(
    [floorUrl, wallUrl, pillarUrl, torchUrl, bannerUrl, castleUrl, glowUrl, mistUrl, archUrl].map(loadImage),
  );
  Object.assign(galleryArt, { floor, wall, pillar, torch, banner: nightBanner(banner), castle, glow, mist, arch });
}
