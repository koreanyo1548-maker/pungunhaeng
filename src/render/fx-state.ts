import type { DamageNumber } from './damage-numbers';
// What is only drawn: particles, rings, labels, falling enemies, trails … (2026-12-04, docs/archive/refactor-audit.md 5단계:
// these lived in the game state G before; the rules add them through the presentation port, core/presentation.ts).
// Reset when a run starts (app/flow.ts). Nothing here changes the game.

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  color: string;
}
export interface Ring {
  x: number;
  y: number;
  color: string;
  r: number;
  max: number;
  life: number;
  total: number;
}
export interface Label {
  text: string;
  x: number;
  y: number;
  color: string;
  size: number;
  life: number;
  total: number;
  /** seconds before it shows */
  delay?: number;
}
export interface Impact {
  x: number;
  y: number;
  color: string;
  size: number;
  life: number;
  total: number;
}
/** a falling enemy left where it fell */
export interface Wreck {
  image: any;
  chest?: boolean;
  artSize: number;
  x: number;
  y: number;
  type: number;
  size: number;
  angle: number;
  spin: number;
  life: number;
  total: number;
  boss: boolean;
  pose: number;
}
export interface ContactFx {
  x: number;
  y: number;
  kind: string;
  finishing: boolean;
  size: number;
  angle: number;
  life: number;
  total: number;
  chips: { angle: number; speed: number; size: number }[];
}
export interface PaintedFx {
  row: number;
  x: number;
  y: number;
  size: number;
  life: number;
  total: number;
  angle: number;
  delay: number;
  alpha: number;
}
export interface BossTrail {
  type: number;
  x: number;
  y: number;
  size: number;
  pose: number;
  life: number;
  total: number;
}
export interface Afterimage {
  x: number;
  y: number;
  pose: number;
  angle: number;
  life: number;
  total: number;
}
export interface Footprint {
  x: number;
  y: number;
  life: number;
  total: number;
  tier: number;
}
/** a column strike's picture (the damage is already done, systems/combat.ts) */
export interface Strike {
  x: number;
  y: number;
  skill?: string;
  w: number;
  color: string;
  art?: string;
  life: number;
  total: number;
}
export interface BossIntro {
  type: number;
  life: number;
  total: number;
  name: string;
  color: string;
}
export interface Finisher {
  x: number;
  y: number;
  life: number;
  total: number;
}

function createFxState() {
  return {
    particles: [] as Particle[],
    labels: [] as Label[],
    damage: [] as DamageNumber[],
    rings: [] as Ring[],
    wrecks: [] as Wreck[],
    impacts: [] as Impact[],
    contactFX: [] as ContactFx[],
    paintedFX: [] as PaintedFx[],
    bossTrails: [] as BossTrail[],
    afterimages: [] as Afterimage[],
    footprints: [] as Footprint[],
    strikes: [] as Strike[],
    bossIntro: null as BossIntro | null,
    finisher: null as Finisher | null,
  };
}
export const FX = createFxState();
/** a new run: nothing left on screen from the last */
export function resetFx() {
  Object.assign(FX, createFxState());
}
