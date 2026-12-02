import skyUrl from '../assets/images/perspective/sky.webp';
import cloudsUrl from '../assets/images/perspective/clouds.webp';
import { cropArt, loadImage } from './image';

export let skyBackdrop: HTMLImageElement;
export let skyClouds: HTMLCanvasElement[] = [];

export async function loadSkyArt() {
  const [sky, clouds] = await Promise.all([skyUrl, cloudsUrl].map(loadImage));
  skyBackdrop = sky;
  skyClouds = [0, 1].map(col => cropArt(clouds, 2, 1, col, 0));
}
