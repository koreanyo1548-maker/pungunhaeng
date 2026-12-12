// 요격전 (2026-12-09, docs/raid-mode.md, data/modes.ts): rows come as formations that weave, sweep and dive, and
// some of their bats fire a shot at the hero. Everything else is the stage's (S1's numbers: tiers, health, speed,
// 운석, 결정체, 정예 적, the boss), so a wave is a row of five as the stage mode makes it (entities/enemies.ts
// spawnRow): only where its slots start and how they fly differ. Gameplay random only (core/rng.ts), so a run is
// reproducible; it is never called in the stage mode, which keeps its rolls exactly.
import { run, runHero } from '../core/run';
import { G } from '../core/context';
import { W } from '../core/dom';
import { clamp, rnd } from '../core/math';
import { random } from '../core/rng';
import { present } from '../core/presentation';
import { tone } from '../core/audio';
import type { Enemy, Flight } from '../core/state-types';
import { RAID } from '../data/modes';
import type { FormationKind, RaidRole } from '../data/modes';
import { spawnRow } from '../entities/enemies';
import type { RowPlace } from '../entities/enemies';
import { ladderStep, stageProgress, strongTier } from './ladder';

/** the run is a 요격전 */
export const raidOn = () => G.state?.mode === 'raid';

/** the stretch of the run's rhythm at this point of the stage (RAID.rhythm) */
export function raidRole(): RaidRole {
  const p = stageProgress();
  let role = RAID.rhythm[0];
  for (const r of RAID.rhythm) if (p >= r.from) role = r;
  return role;
}
/** how far apart 요격전's rows come now, against the stage's row gap */
export const raidGap = () => raidRole().gap;

/** a formation for the next wave, by weight among those open at this point of the stage (and in the role's kinds) */
function pickFormation(role: RaidRole): FormationKind {
  const open = RAID.formations.filter(f => stageProgress() >= f.from && (!role.kinds || role.kinds.includes(f.kind))),
    total = open.reduce((n, f) => n + f.weight, 0);
  let roll = random() * total;
  for (const f of open) {
    if (roll < f.weight) return f.kind;
    roll -= f.weight;
  }
  return open[0].kind;
}

/** where a dive wave holds before diving, by its place */
const HOVER_Y = (i: number) => 50 + (i % 2) * 34;
/** seconds a dive wave's bat holds before it dives (one after another) */
const HOLD = (i: number) => 0.7 + i * 0.32;
/** the weave of a snake wave: across the middle, `SNAKE.amp` px either side */
const SNAKE = { amp: 150, rate: 2.2, lag: 0.55 };
const snakeX = (f: { dir: number; i: number }, t: number) =>
  W / 2 + f.dir * SNAKE.amp * Math.sin(t * SNAKE.rate - f.i * SNAKE.lag);
/** a sweep wave crosses the field this fast (px/s), turning back at its sides */
const SWEEP = 95;
/** a position reflected inside the field (24 to W − 24) */
function bounce(x: number) {
  const lo = 24,
    span = W - 48,
    u = (((x - lo) % (2 * span)) + 2 * span) % (2 * span);
  return lo + (u <= span ? u : 2 * span - u);
}

/** Starts and paths of a wave's five slots. */
function placeOf(kind: FormationKind, dir: number): RowPlace {
  const fly = (i: number, x0: number): Flight => ({ kind, t: 0, i, dir, x0 });
  switch (kind) {
    // a V: the middle ahead, the wings behind, straight on
    case 'v':
      return i => {
        const x = 48 + i * 96;
        return { x, y: -70 - Math.abs(i - 2) * 46, fly: fly(i, x) };
      };
    // single file, weaving across the middle
    case 'snake':
      return i => {
        const f = fly(i, 0);
        return { x: snakeX(f, 0), y: -70 - i * 62, fly: f };
      };
    // a slanting line crossing the field
    case 'sweep':
      return i => {
        const x = dir > 0 ? 40 + i * 58 : W - 40 - i * 58;
        return { x, y: -70 - i * 40, fly: fly(i, x) };
      };
    // a line far ahead, holding, then diving at the hero one by one
    case 'dive':
      return i => {
        const x = 48 + i * 96;
        return { x, y: -70, fly: fly(i, x) };
      };
  }
}

/** A 요격전 wave: a row of five in a formation, as strong as its role (RAID.rhythm) says; the role's shooters of
 *  its bats will fire, each its shots. */
export function spawnWave() {
  const role = raidRole(),
    kind = pickFormation(role),
    dir = random() < 0.5 ? -1 : 1,
    fodder = RAID.fodder[ladderStep() - 1],
    retier = role.tiers === 'fodder' ? () => fodder : role.tiers === 'strong' ? () => strongTier() : undefined,
    id = spawnRow(placeOf(kind, dir), retier),
    mates = G.enemies.filter(e => e.row === id && !e.dead && !e.chest && !e.rock && e.fly);
  if (role.banner && run().raidBanner !== role.name) {
    run().raidBanner = role.name;
    present.announce(role.name, '편대가 몰려온다', '', '#ff4a4a', 1.4);
    tone(150, 0.4, 'sawtooth', 0.08, 90);
  }
  for (let n = 0; n < role.shooters && mates.length; n++) {
    const e = mates.splice(Math.floor(random() * mates.length), 1)[0];
    e.fly!.gun = rnd(RAID.gun.delay[0], RAID.gun.delay[1]);
    e.fly!.guns = role.shots - 1;
  }
}

/** One step of a 요격전 bat: along its formation at the rows' speed (`speed`, px/s), and its shot when due. */
export function flyFormation(e: Enemy, dt: number, speed: number) {
  const f = e.fly!;
  f.t += dt;
  switch (f.kind) {
    case 'v':
      e.y += speed * dt;
      e.x = f.x0 + Math.sin(f.t * 2.4 + f.i) * 8;
      break;
    case 'snake':
      e.y += speed * dt;
      e.x = clamp(snakeX(f, f.t), 24, W - 24);
      break;
    case 'sweep':
      e.y += speed * dt;
      e.x = bounce(f.x0 + f.dir * SWEEP * f.t);
      break;
    case 'dive':
      if (f.tx === undefined) {
        // in to its place far ahead, then holding there, swaying
        const hold = HOVER_Y(f.i);
        e.y = Math.min(hold, e.y + speed * dt) + (e.y >= hold ? Math.sin(f.t * 5 + f.i) * 0.6 : 0);
        e.x = f.x0 + Math.sin(f.t * 1.8 + f.i) * 14;
        if (f.t >= HOLD(f.i) && e.y >= hold - 2) f.tx = clamp(runHero().x, 24, W - 24);
      } else {
        // the dive: faster than the rows, bending toward where the hero was when it started
        e.y += speed * 1.35 * dt;
        e.x += (f.tx - e.x) * (1 - Math.exp(-dt * 2.6));
      }
      break;
  }
  gun(e, f, dt, speed);
}

/** a shooter's one shot: aimed where the hero is, once it has been in range for its delay */
function gun(e: Enemy, f: Flight, dt: number, speed: number) {
  if (f.gun === undefined || f.tx !== undefined) return;
  const g = RAID.gun,
    hero = runHero();
  if (e.y < g.from || e.y > hero.y - g.clear) return;
  f.gun -= dt;
  if (f.gun > 0) return;
  // more shots to come (a 사수 stretch): the next after RAID.refire
  f.gun = f.guns ? RAID.refire : undefined;
  if (f.guns) f.guns--;
  fireAt(e.x, e.y, hero.x, speed + g.speed, e.color ?? '#ff8f6e');
}
/** a shot from (x, y) to arrive at the hero's line at `toX` (also 균열's, systems/rift.ts) */
export function fireAt(x: number, y: number, toX: number, vy: number, color: string) {
  const g = RAID.gun,
    time = Math.max(0.2, (runHero().y - y) / vy),
    vx = clamp((toX - x) / time, -g.maxVx, g.maxVx);
  G.hazards.push({ kind: 'orb', x, y: y + 16, vx, vy, r: g.r, warn: 0, color });
  present.burst(x, y + 16, color, 6, 90);
  tone(620, 0.05, 'square', 0.025, 420);
}

/** 요격전's 정예 적: a fan of shots at the hero every few seconds while it is in range. */
export function eliteGun(e: Enemy, dt: number) {
  const g = RAID.eliteGun,
    hero = runHero();
  if (e.y < RAID.gun.from || e.y > hero.y - RAID.gun.clear) return;
  e.shotIn = (e.shotIn ?? g.first) - dt;
  if (e.shotIn > 0) return;
  e.shotIn = g.every;
  for (let k = 0; k < g.n; k++) fireAt(e.x, e.y, hero.x + (k - (g.n - 1) / 2) * g.spread, 320, e.color ?? '#ffcf6a');
}
