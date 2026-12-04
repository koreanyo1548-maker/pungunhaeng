import skyUrl from '../assets/images/perspective/sky.webp';
import sceneryUrl from '../assets/images/perspective/scenery.webp';
import { cropArt, loadImage } from './image';

export let skyBackdrop: HTMLImageElement;
/** Castle, arch, tower, billowing cloud, long cloud, mist (3 × 2 atlas). */
export let skyScenery: HTMLCanvasElement[] = [];

export async function loadSkyArt() {
  const [sky, scenery] = await Promise.all([skyUrl, sceneryUrl].map(loadImage));
  skyBackdrop = sky;
  skyScenery = Array.from({ length: 6 }, (_, i) => cropArt(scenery, 3, 2, i % 3, Math.floor(i / 3)));
}
