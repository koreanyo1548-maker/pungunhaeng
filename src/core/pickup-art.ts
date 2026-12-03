import sheetUrl from '../assets/images/pickups/combat.webp';
import type { PickupKind } from '../entities/pickups';
import { cropArt, loadImage } from './image';

const cells = ['coin', 'magnet', 'double', 'dual', 'hyper'] as const satisfies readonly PickupKind[];
export const pickupArt: Partial<Record<PickupKind, HTMLCanvasElement>> = {};
const pictures: Partial<Record<PickupKind, string>> = {};

export async function loadPickupArt() {
  const sheet = await loadImage(sheetUrl);
  cells.forEach((kind, index) => {
    const icon = cropArt(sheet, 3, 2, index % 3, Math.floor(index / 3));
    pickupArt[kind] = icon;
    pictures[kind] = icon.toDataURL();
  });
}

export function pickupPicture(kind: PickupKind) {
  return pictures[kind] ?? '';
}
