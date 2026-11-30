// 권능 결정체 art (Codex #71, art/sources/power-crystal/README.md): the aura loop (4 frames, 256 px cells, centre
// (128,128)), the crystal above the enemy (one 128 px picture) and the HUD icon (256 px, shown small).
import auraUrl from '../assets/images/power-crystal/aura-loop.webp';
import gemUrl from '../assets/images/power-crystal/crystal.webp';
import iconUrl from '../assets/images/power-crystal/hud-icon.webp';
import { cropArt, loadImage } from './image';

/** the aura's frames, weak → rising → peak → falling, looped at CRYSTAL_AURA_FPS */
export let crystalAura: HTMLCanvasElement[] = [];
export let crystalGem: HTMLImageElement | null = null;
/** the HUD strip's icon (an <img> source) */
export const crystalIconUrl: string = iconUrl;
export const CRYSTAL_AURA_FPS = 4;
/** drawn sizes in px (the README's suggestion) */
export const CRYSTAL_AURA_SIZE = 120;
export const CRYSTAL_GEM_SIZE = 32;

export async function loadCrystalArt() {
  const [aura, gem] = await Promise.all([auraUrl, gemUrl].map(loadImage));
  crystalAura = [0, 1, 2, 3].map(col => cropArt(aura, 4, 1, col, 0));
  crystalGem = gem;
}
