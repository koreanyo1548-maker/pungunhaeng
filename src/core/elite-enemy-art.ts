import eliteUrl from '../assets/images/elite/wing-loop.webp';
import { cropArt, loadImage, makeWhite } from './image';

export const ELITE_WING_FPS = 6;
export const eliteFrames: HTMLCanvasElement[] = [];
export const eliteWhites: HTMLCanvasElement[] = [];

export async function loadEliteEnemyArt() {
  const sheet = await loadImage(eliteUrl);
  eliteFrames.splice(0, eliteFrames.length, ...[0, 1, 2, 3].map(col => cropArt(sheet, 4, 1, col, 0)));
  eliteWhites.splice(0, eliteWhites.length, ...eliteFrames.map(makeWhite));
}
