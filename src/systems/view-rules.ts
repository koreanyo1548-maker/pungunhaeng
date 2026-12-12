// The rules that differ between the two views (2026-12-04, docs/archive/refactor-audit.md 4단계). The perspective view (원근,
// the default) judges things as faces at the hero's face (systems/plane.ts); the top view (탑뷰, `#view=top`) keeps
// its old boxes and distances. Both keep the same promise (ViewRules), so the game asks `viewRules` and never which
// view it is in. Drawing has its own one place (render/perspective.ts: atWorld, atReach …).
// (For a later mode that picks the view in the lobby: the view is chosen once, here and in core/view.ts.)
import { runHero } from '../core/run';
import type { Enemy, Foe, Hazard, Pickup } from '../core/state-types';
import { G } from '../core/context';
import { BOSS_Y, H } from '../core/dom';
import { enemyR, heroBody } from '../core/view';
import { TUNE } from '../data/tune';
import { PICKUP_FALL, PICKUP_REACH } from '../data/pickups';
import { grazeReach } from './hero-effects';
import { SHOT_SLAB, atPlane, brushes, enemyFace, hazardFace, planeRules, takes, touches } from './plane';

/** what a thing does to the hero this step */
export type Contact = 'touch' | 'graze' | null;

export interface ViewRules {
  id: 'top' | 'ref';
  /** a body (an enemy, the 정예 적, the boss's charge) touches the hero this step, moving from `prevY` */
  bodyHits(e: Foe, prevY: number): boolean;
  /** an enemy of a row reaching the hero: it touches (hurts) or passes close (스침, once: `e.grazed`) */
  enemyContact(e: Enemy, prevY: number): Contact;
  /** a 운석, orb or bullet reaching the hero */
  hazardContact(h: Hazard, prevY: number): Contact;
  /** how deep (along the field) a shot meets an enemy whose hit reach across is `r` */
  shotDepth(r: number): number;
  /** a pickup not caught by the magnet: how it moves this step (before the screen edges throw it back) */
  pickupFall(p: Pickup, dt: number): void;
  /** the hero takes a 골드 or item this step (it moved from `prevX`, `prevY`) */
  pickupTaken(p: Pickup, prevX: number, prevY: number): boolean;
  /** where the boss stands, and where it comes in and back from */
  bossRestY: number;
  bossFarY: number;
  /** what the boss throws: orbs judged at the hero's face, or the top view's bullets */
  bossThrows: 'orbs' | 'bullets';
  /** seconds the boss's charge runs (from where it starts) */
  chargeTime(y: number): number;
}

/** 원근: things are faces judged as they cross the hero's face (systems/plane.ts) */
const PERSPECTIVE: ViewRules = {
  id: 'ref',
  bodyHits: (e, prevY) => atPlane(prevY, e.y) && touches(e.x, enemyFace(e)),
  enemyContact(e, prevY) {
    if (runHero().hp <= 0 || !atPlane(prevY, e.y)) return null;
    const f = enemyFace(e);
    if (touches(e.x, f)) return 'touch';
    return !e.grazed && brushes(e.x, f, grazeReach()) ? 'graze' : null;
  },
  hazardContact(h, prevY) {
    if (h.dead || runHero().hp <= 0 || !atPlane(prevY, h.y)) return null;
    const f = hazardFace(h);
    if (touches(h.x, f)) return 'touch';
    return !h.grazed && brushes(h.x, f, grazeReach()) ? 'graze' : null;
  },
  shotDepth: () => SHOT_SLAB,
  // (2026-12-02, the user's call "A"): it lies on the field where it fell and comes with it, as the field's joints
  // do (its pop is drawn as a hop, render/perspective.ts); it is not thrown up nor does it fall
  pickupFall(p) {
    p.vy = 0;
    p.y += G.scrollStep;
  },
  // its centre inside the hero's whole picture, across and along the field (2026-12-09); one that has passed the
  // picture's bottom is missed
  pickupTaken: (p, _prevX, prevY) => takes(p.x, prevY, p.y),
  // far away, its head just below the boss bar (centre at about 29% of the screen; the user, 2026-12-03)
  bossRestY: 120,
  bossFarY: -260,
  bossThrows: 'orbs',
  // from far away it runs on till it is out past the hero, and comes back from far away
  chargeTime: y => (H + 140 - y) / 920,
};

/** 탑뷰: the old boxes around each thing and distances to the hero's point */
const TOP: ViewRules = {
  id: 'top',
  bodyHits: e =>
    Math.abs(runHero().x - e.x) < enemyR(e) + heroBody(10) && Math.abs(runHero().y - e.y) < enemyR(e) + heroBody(12),
  enemyContact(e) {
    // 스침: an enemy passing close beside the player (not touching) counts once. Between two enemies of a row both
    // count, so slipping through a gap is two.
    if (
      !e.grazed &&
      runHero().hp > 0 &&
      Math.abs(e.y - runHero().y) < enemyR(e) + heroBody(12) &&
      Math.abs(e.x - runHero().x) >= enemyR(e) + heroBody(10) &&
      Math.abs(e.x - runHero().x) < enemyR(e) + heroBody(10) + heroBody(TUNE.grazeRadius * grazeReach() * 1.15)
    )
      return 'graze';
    return TOP.bodyHits(e, e.y) ? 'touch' : null;
  },
  hazardContact(h) {
    const body = heroBody(10),
      d = Math.hypot(h.x - runHero().x, h.y - runHero().y);
    if (
      !h.grazed &&
      !h.dead &&
      d >= h.r + body &&
      d < h.r + body + heroBody(TUNE.grazeRadius * grazeReach()) &&
      runHero().hp > 0
    )
      return 'graze';
    return !h.dead && d < h.r + body ? 'touch' : null;
  },
  shotDepth: r => r,
  // it pops up and falls; an item hangs at the top of its pop (BASELINE.itemHang) before it falls
  pickupFall(p, dt) {
    if (p.hang > 0 && p.vy >= 0) {
      p.hang -= dt;
      p.vy = 0;
    } else p.vy = Math.min(PICKUP_FALL.max, p.vy + PICKUP_FALL.gravity * dt);
    p.y += p.vy * dt;
  },
  // within PICKUP_REACH of the hero's point (골드 nearer, items farther), before or after this step's move
  pickupTaken(p, prevX, prevY) {
    const take = heroBody(p.kind === 'coin' ? PICKUP_REACH.coin : PICKUP_REACH.item),
      { x, y } = runHero();
    return Math.hypot(x - prevX, y - prevY) < take || Math.hypot(x - p.x, y - p.y) < take;
  },
  bossRestY: BOSS_Y,
  bossFarY: -140,
  bossThrows: 'bullets',
  chargeTime: () => 0.82,
};

/** the rules of the view this page plays in */
export const viewRules: ViewRules = planeRules ? PERSPECTIVE : TOP;
