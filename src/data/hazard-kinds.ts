import type { HazardKind } from '../core/state-types';

// What each kind of hazard is, as rules (2026-12-04, docs/archive/refactor-audit.md 2단계: these were `kind === '…'` checks in
// the loop, the face rules and the renderer). A new kind is one row here plus its picture (render/projectiles.ts
// HAZARD_ART); the type (core/state-types.ts Hazard) makes both lists complete.

export interface HazardKindDef {
  /** its drawn width at the hero's depth from its radius (× WORLD there), for its face (systems/plane.ts) */
  width: (r: number) => number;
  /** which measured body/outline ratios its face uses (systems/plane.ts FACE) */
  face: 'meteor' | 'orb' | 'spear';
  /** it falls faster as the rows come down faster (systems/ladder.ts descentFactor) */
  withDescent: boolean;
  /** 원근: it falls from the sky (drawn in the air, judged at its shadow); otherwise it moves on the field */
  inAir: boolean;
  /** how its warning is shown: `road` (원근 a red road with a centre line; 탑뷰 a band with '!') or `line` (a thin
   *  dashed line) */
  warning: 'road' | 'line';
}

export const HAZARD_KINDS: Record<HazardKind, HazardKindDef> = {
  // 운석: as drawn, a 2.7 × 1.25 × r square
  meteor: { width: r => r * 3.375, face: 'meteor', withDescent: true, inAir: true, warning: 'road' },
  // the boss's 낙석: a 운석's stone, falling at its own pace (the attack's timing is the boss's, not the rows')
  boulder: { width: r => r * 3.375, face: 'meteor', withDescent: false, inAir: true, warning: 'road' },
  // boss orb (원근): the sphere with its glow, 2.75 r
  orb: { width: r => r * 2.75, face: 'orb', withDescent: false, inAir: false, warning: 'road' },
  // 죽창 (to be removed)
  spear: { width: r => r * 4, face: 'spear', withDescent: false, inAir: false, warning: 'line' },
  // boss bullet (탑뷰): judged as a 죽창 was
  bullet: { width: r => r * 4, face: 'spear', withDescent: false, inAir: false, warning: 'road' },
};
