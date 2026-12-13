// What the game shows, as the rules see it (2026-12-04, docs/archive/refactor-audit.md 5단계: D — the rules depend on this
// port, not on the renderer or the HUD). Rules (systems/, entities/) call `present.*`; the renderer and the HUD fill
// it in once at start (render/present-install.ts, from main.ts). Calls are synchronous and in the same order as
// before, so nothing is drawn differently. Until it is filled in, every call does nothing.
import type { Foe } from './state-types';

export interface Presentation {
  // ---- effects on the field (render/fx.ts)
  burst(x: number, y: number, color: string, n?: number, force?: number): void;
  impact(x: number, y: number, color: string, size?: number): void;
  /** a label; `delay` seconds before it shows */
  label(text: string, x: number, y: number, color?: string, size?: number, delay?: number): void;
  /** the damage a hit did, over what it hit (`key`: hits on one thing add up); `screen`: at a place on the screen
   *  (조준전), not on the field */
  damage(key: object, x: number, y: number, amount: number, crit: boolean, screen?: boolean): void;
  paintFX(
    row: number,
    x: number,
    y: number,
    size: number,
    life?: number,
    angle?: number,
    delay?: number,
    alpha?: number,
  ): void;
  ring(x: number, y: number, color: string, r?: number, max?: number, life?: number): void;
  /** a falling enemy left where it fell (`life` seconds) */
  wreck(e: Foe, life: number): void;
  /** a game moment with its own effect (src/fx: the registry picks the effect and its 안) */
  moment(moment: 'kill' | 'eliteKill', at: { x: number; y: number; size: number; color: string; foe?: Foe }): void;
  /** one particle (dust under the hero's feet) */
  particle(p: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    max: number;
    r: number;
    color: string;
  }): void;
  /** the hero's afterimage as it steps or runs fast (at most 8 kept) */
  afterimage(a: { x: number; y: number; pose: number; angle: number; life: number }): void;
  /** a footprint on the ground (tier 0: running, 1: a 도약 landing) */
  footprint(f: { x: number; y: number; life: number; tier: number }): void;
  /** a column strike's picture (its damage is already done) */
  strike(s: { x: number; y: number; skill?: string; w: number; color: string; art?: string; life: number }): void;
  /** column strikes age (called where the 권능 step, systems/abilities.ts) */
  ageStrikes(dt: number): void;
  /** the boss's afterimage as it charges */
  bossTrail(t: { type: number; x: number; y: number; size: number; pose: number; life: number }): void;
  /** the boss's name card as it comes */
  bossIntro(i: { type: number; name: string; color: string; life: number }): void;
  /** the boss's finishing flash where it fell */
  finisher(x: number, y: number): void;
  // ---- the big moments (render/spectacle.ts, 2026-12-09 연출 점검)
  /** the hero was hit */
  hurt(): void;
  /** a 필살기 went off: the hero's cut-in with its name */
  cutin(c: { hero: string; name: string; heroName: string; color: string }): void;
  /** the boss fell: white-out, light, then 격파 (`next`: the stage it opens, or '') */
  stageClear(c: { boss: string; stage: number; next: string; color: string; total: number }): void;
  /** a hit or a kill's chips on an enemy (render/contact-fx.ts) */
  contactFX(e: Foe, finishing?: boolean): void;
  /** a pixelfx effect; false when it is off or full (the caller shows a simpler effect) */
  pfx(kind: string, x: number, y: number, extra?: Record<string, unknown>): boolean;
  /** pixelfx effects are on */
  pfxOn(): boolean;
  // ---- 권능 and callouts (render/skill-animation.ts, render/callout.ts)
  /** a 권능's animation; false when it has none (the caller shows a plain effect) */
  skillCue(
    id: string,
    x: number,
    y: number,
    size?: number,
    impact?: boolean,
    follow?: boolean,
    area?: boolean,
    effectRow?: number,
  ): boolean;
  skillBurst(id: string, x: number, y: number, size: number, duration: number, color: string): void;
  queueSkillLearn(id: string): void;
  skillCallout(s: { id: string }): void;
  resetCallout(s: object): void;
  actionCallout(kind: string): void;
  /** a 권능 결정체 flying to its strip (render/crystal-art.ts) */
  startCrystalFlight(x: number, y: number): void;
  // ---- the HUD (ui/hud.ts)
  syncHUD(): void;
  notify(text: string, duration?: number, portrait?: string): void;
  announce(top: string, title: string, sub: string, color?: string, duration?: number): void;
}

const nothing = () => {};
export const present: Presentation = {
  burst: nothing,
  impact: nothing,
  label: nothing,
  damage: nothing,
  paintFX: nothing,
  ring: nothing,
  wreck: nothing,
  moment: nothing,
  particle: nothing,
  afterimage: nothing,
  footprint: nothing,
  strike: nothing,
  ageStrikes: nothing,
  bossTrail: nothing,
  bossIntro: nothing,
  finisher: nothing,
  hurt: nothing,
  cutin: nothing,
  stageClear: nothing,
  contactFX: nothing,
  pfx: () => false,
  pfxOn: () => false,
  skillCue: () => false,
  skillBurst: nothing,
  queueSkillLearn: nothing,
  skillCallout: nothing,
  resetCallout: nothing,
  actionCallout: nothing,
  startCrystalFlight: nothing,
  syncHUD: nothing,
  notify: nothing,
  announce: nothing,
};
/** the renderer and the HUD fill the port in (render/present-install.ts) */
export function installPresentation(p: Presentation) {
  Object.assign(present, p);
}
