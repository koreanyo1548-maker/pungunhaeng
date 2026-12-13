// 조준전 (2026-12-11, docs/aim-mode.md, data/modes.ts AIM): a mode in depth. The hero stands still, large at the
// bottom of the screen, seen from behind; the player moves an aim point (drag, keys) and the hero's basic shots fly
// from its muzzle to whatever is under it. Formations of bats come from far away toward the hero; what reaches the
// hero takes from its health gauge. The whole mode runs here, on its own lists (not G.enemies, G.shots or G.hazards),
// and is drawn by render/aim-view.ts; the rest of the run (the hero, 필살기, the score, the result) is shared.
// The world: x across (right +), h up (the hero's feet line is about 0), z deep from the camera. A point is drawn at
// (240 + f·x / z, horizon − f·(h − height) / z), `f / z` px a unit (aimProject).
// Gameplay random only (core/rng.ts) for what plays; the effects' own (fxRnd) for what is only seen.
import { run, runHero } from '../core/run';
import { G } from '../core/context';
import { W } from '../core/dom';
import { clamp, rnd } from '../core/math';
import { random } from '../core/rng';
import { present } from '../core/presentation';
import { boom, chime, tone } from '../core/audio';
import { profile, saveProfile } from '../core/profile';
import { sceneFlow } from '../core/scene-port';
import type { AimBoss, AimFoe, AimPoint, AimState } from '../core/state-types';
import { AIM } from '../data/modes';
import type { AimFormation } from '../data/modes';
import { BASELINE } from '../data/baseline';
import { TUNE } from '../data/tune';
import { HEROES } from '../data/heroes';
import { TIME_STOP_SECONDS, VOLLEY, GOLD_RAIN } from '../data/blasts';
import type { BlastKind } from '../data/blasts';
import { attackBonus, coinsForKill, heroAttack } from './hero-effects';
import { factor } from './factors';
import { activeHeroId } from './formation';
import { enemyHealth, region } from './stage-info';
import { bossScore, comboMult, killScore, addScore } from './score';

/** the run is a 조준전 */
export const aimOn = () => G.state?.mode === 'aim';
/** the 조준전 run in play */
export const aim = (): AimState => run().aim as AimState;

const CAM = AIM.camera;
/** where a world point is drawn: screen x, y and px a unit */
export function aimProject(x: number, h: number, z: number) {
  const s = CAM.f / Math.max(0.05, z);
  return { x: W / 2 + x * s, y: CAM.horizon - (h - CAM.height) * s, s };
}
/** the point on the line from the camera through the screen point (sx, sy), `z` deep */
function onRay(sx: number, sy: number, z: number): AimPoint {
  return { x: ((sx - W / 2) / CAM.f) * z, h: CAM.height - ((sy - CAM.horizon) / CAM.f) * z, z };
}
/** where the hero's shots start (its staff, its bell…) */
export function muzzle(): AimPoint {
  const m = AIM.muzzle[activeHeroId()] ?? { x: 0.2, h: 0.55 };
  return { x: m.x, h: m.h, z: AIM.hero.z };
}
const BODY: AimPoint = { x: AIM.hero.body.x, h: AIM.hero.body.h, z: AIM.hero.z };
/** the colour of each bat row (its kill burst and its shots) */
export const BAT_COLORS = ['#9be37a', '#7fc8ff', '#c49bff', '#ffd36a', '#ff7a6a', '#ff9ad5'];

export function createAim(): AimState {
  return {
    rx: W / 2,
    ry: 300,
    hp: AIM.health,
    maxHp: AIM.health,
    hurt: 0,
    trail: AIM.health,
    wave: 0,
    waveIn: AIM.first,
    foes: [],
    orbs: [],
    shots: [],
    fire: 0,
    muzzle: 0,
    volleyNext: 0,
    travel: 0,
  };
}

// ── the aim point ──────────────────────────────────────────────────────────────────────────────────────────────

/** moves the aim point to (x, y) on the screen, kept inside its bounds */
export function aimAt(x: number, y: number) {
  const a = aim();
  a.rx = clamp(x, AIM.reticle.x[0], AIM.reticle.x[1]);
  a.ry = clamp(y, AIM.reticle.y[0], AIM.reticle.y[1]);
}
/** 조준 보조 on or off (kept in the profile) */
export function toggleAssist() {
  profile.aimAssist = !profile.aimAssist;
  saveProfile();
  tone(profile.aimAssist ? 880 : 440, 0.06, 'triangle', 0.05, profile.aimAssist ? 1320 : 330);
}

/** what can be aimed at: the enemies, the boss and the enemy shots, live and in front */
function targets(a: AimState): (AimPoint & { r: number; dead?: boolean })[] {
  const list: (AimPoint & { r: number; dead?: boolean })[] = [];
  for (const e of a.foes) if (!e.dead && e.z < AIM.spawnZ + 4) list.push(e);
  for (const o of a.orbs) if (!o.dead) list.push(o);
  if (a.boss && !a.boss.dead) list.push(a.boss);
  return list;
}
/** the nearest thing (least deep) drawn under the aim point */
function underAim(a: AimState) {
  let best: (AimPoint & { r: number; dead?: boolean }) | undefined;
  for (const t of targets(a)) {
    const p = aimProject(t.x, t.h, t.z);
    if (Math.hypot(p.x - a.rx, p.y - a.ry) < t.r * p.s + 12 && (!best || t.z < best.z)) best = t;
  }
  return best;
}
function steer(a: AimState, dt: number) {
  const k = AIM.reticle.keys * dt;
  let manual = !!G.pointer;
  if (G.keys.has('ArrowLeft') || G.keys.has('a')) ((a.rx -= k), (manual = true));
  if (G.keys.has('ArrowRight') || G.keys.has('d')) ((a.rx += k), (manual = true));
  if (G.keys.has('ArrowUp') || G.keys.has('w')) ((a.ry -= k), (manual = true));
  if (G.keys.has('ArrowDown') || G.keys.has('s')) ((a.ry += k), (manual = true));
  // 조준 보조: pulled toward the nearest enemy (on the screen) within reach; weaker while the player steers
  if (profile.aimAssist) {
    let best: { x: number; y: number } | undefined,
      bestD: number = AIM.assist.reach;
    for (const t of targets(a)) {
      const p = aimProject(t.x, t.h, t.z),
        d = Math.hypot(p.x - a.rx, p.y - a.ry);
      if (d < bestD) ((bestD = d), (best = p));
    }
    if (best) {
      const f = 1 - Math.exp(-dt * (manual ? AIM.assist.dragPull : AIM.assist.pull));
      a.rx += (best.x - a.rx) * f;
      a.ry += (best.y - a.ry) * f;
    }
  }
  aimAt(a.rx, a.ry);
}

// ── waves ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** the role of wave w (AIM.rhythm) */
export const aimRole = (w: number) => AIM.roles[AIM.rhythm[Math.min(AIM.rhythm.length, Math.max(1, w)) - 1]];

function pickFormation(w: number, kinds?: AimFormation[]): AimFormation {
  const open = AIM.formations.filter(f => w >= f.from && (!kinds || kinds.includes(f.kind))),
    total = open.reduce((n, f) => n + f.weight, 0);
  let roll = random() * total;
  for (const f of open) {
    if (roll < f.weight) return f.kind;
    roll -= f.weight;
  }
  return open[0].kind;
}
/** a slot's place in its formation (across, up) at the wave's time `t`, and how much deeper it starts */
function place(e: AimFoe, t: number): { x: number; h: number; dz: number } {
  const { i, n, cx, ch, dir } = e,
    mid = i - (n - 1) / 2;
  switch (e.kind) {
    // a V, its point first, swaying
    case 'v': {
      const k = i === 0 ? 0 : (i % 2 ? -1 : 1) * Math.ceil(i / 2);
      return { x: cx + k * 1.3 + Math.sin(t * 1.2) * 0.8, h: ch + Math.abs(k) * 0.5, dz: Math.abs(k) * 1.6 };
    }
    // a slanting line swinging across the sky
    case 'sweep':
      return { x: dir * 4 * Math.cos(t * 0.55) + mid * 1.4, h: ch + mid * 0.3 * dir, dz: 0 };
    // a ring turning
    case 'ring': {
      const ang = (Math.PI * 2 * i) / n + t * 1.3 * dir;
      return { x: cx + Math.cos(ang) * 1.9, h: ch + Math.sin(ang) * 1.9, dz: 0 };
    }
    // single file, weaving
    case 'snake':
      return { x: cx + Math.sin(t * 1.7 - i * 0.65) * 3, h: ch + Math.cos(t * 1.2 - i * 0.65) * 1.3, dz: i * 2.4 };
    // a line far away, holding before it dives
    case 'dive':
      return { x: mid * 1.8, h: ch + Math.sin(t * 2 + i) * 0.15, dz: 0 };
  }
}
/** squeezes `v` into −lim…lim: unchanged within 80% of it, the rest pressed smoothly toward the edge (the order
 *  of a formation's slots is kept, none stack) */
function squeeze(v: number, lim: number) {
  const knee = lim * 0.8,
    a = Math.abs(v);
  return a <= knee ? v : Math.sign(v) * (knee + (lim - knee) * Math.tanh((a - knee) / (lim - knee)));
}
/** a formation's place kept on the screen at depth `z` (2026-12-11 사용자: "가끔 애들이 날아오다가 화면밖으로 나가는
 *  오류"): the screen narrows in the world as a bat comes nearer, a formation's spread does not, so the edge slots of a
 *  wide sweep or V went off its sides between about 13 and 5 deep. The whole bat stays inside, under the HUD's top
 *  (y 70) and over the hero (y 600). Far away it is the gallery's walls that hold it (2026-12-12 사용자: "박쥐 스폰
 *  시작이 벽 안쪽이면 자연스럽게 날아오지 않을까?"): a formation comes in between the pillar lines from its start. */
function onScreen(at: { x: number; h: number; dz: number }, z: number) {
  const half = AIM.look / 2,
    // inside the screen, and between the gallery's pillar lines (render/aim-gallery.ts)
    wide = Math.max(0.3, Math.min(AIM.lane - half, ((W / 2 - 8) / CAM.f) * z - half)),
    top = CAM.height + ((CAM.horizon - 70) / CAM.f) * z - half,
    bottom = CAM.height - ((600 - CAM.horizon) / CAM.f) * z + half,
    mid = (top + bottom) / 2,
    tall = Math.max(0.3, (top - bottom) / 2);
  return { x: squeeze(at.x, wide), h: mid + squeeze(at.h - mid, tall), dz: at.dz };
}
function newFoe(kind: AimFormation, i: number, n: number, w: number, tier: number, over: Partial<AimFoe> = {}): AimFoe {
  const hp = enemyHealth(tier);
  return {
    x: 0,
    h: 0,
    z: AIM.spawnZ,
    hp,
    maxHp: hp,
    rank: Math.min(5, tier - 1),
    r: AIM.r,
    kind,
    i,
    n,
    wave: w,
    t: 0,
    cx: 0,
    ch: 3,
    dir: 1,
    v: AIM.speed(w),
    flash: 0,
    ...over,
  };
}
/** Wave w as its role says (AIM.rhythm): its bats in one formation, or a wall of lines one behind another, each
 *  line its own formation leaning the other way. Fodder bats (a role's tier under the ladder) burst in one shot. */
function spawnWave() {
  const a = aim(),
    w = ++a.wave,
    role = aimRole(w),
    n = role.count(w),
    tier = Math.max(1, Math.min(6, AIM.tier(w) + role.tier)),
    fodder = role.tier < 0,
    mates: AimFoe[] = [];
  let dir = random() < 0.5 ? -1 : 1;
  for (let line = 0; line < (role.lines ?? 1); line++, dir = -dir) {
    const kind = pickFormation(w, role.kinds),
      cx = kind === 'sweep' || kind === 'dive' ? 0 : rnd(-4, 4),
      ch = kind === 'ring' ? rnd(4, 7.5) : rnd(2.5, 7.5),
      back = line * (role.lineGap ?? 0);
    for (let i = 0; i < n; i++) {
      const e = newFoe(kind, i, n, w, tier, {
        cx,
        ch,
        dir,
        v: AIM.speed(w) * role.pace,
        dive: kind === 'dive' ? 'hold' : undefined,
        fodder: fodder || undefined,
      });
      const z = AIM.spawnZ + back,
        at = onScreen(place(e, 0), z);
      Object.assign(e, { x: at.x, h: at.h, z: z + at.dz });
      mates.push(e);
    }
  }
  if (role.banner) {
    present.announce(role.name, '편대가 몰려온다', '', '#ff4a4a', 1.4);
    tone(150, 0.4, 'sawtooth', 0.08, 90);
  }
  // its shooters (not the divers): each fires once
  const shooters = mates.filter(e => !e.dive);
  for (let k = 0; k < role.shooters(w) && shooters.length; k++) {
    const e = shooters.splice(Math.floor(random() * shooters.length), 1)[0];
    e.gun = rnd(AIM.gun.delay[0], AIM.gun.delay[1]);
  }
  a.foes.push(...mates);
  // a 정예 wave: one large bat at its front
  if (AIM.champion.waves.includes(w)) {
    const c = AIM.champion,
      e = newFoe('v', 0, 1, w, tier, {
        cx: 0,
        ch: 4.5,
        rank: 5,
        r: AIM.r * c.look,
        v: AIM.speed(w) * c.pace,
        champion: c.every * 0.6,
      });
    e.hp = e.maxHp = Math.round(e.hp * c.health);
    Object.assign(e, { x: 0, h: 4.5, z: AIM.spawnZ - 4 });
    a.foes.push(e);
    present.announce('정예', '거대 박쥐', '', '#ff9ad5', 1.4);
  }
}

// ── enemy shots ────────────────────────────────────────────────────────────────────────────────────────────────

/** an enemy shot from `from` at the hero's chest (`off` across from it), `speed` units/s */
function fireOrb(from: AimPoint, color: string, damage: number, speed = AIM.gun.speed, off = 0) {
  const to = { x: BODY.x + off, h: BODY.h, z: BODY.z },
    dx = to.x - from.x,
    dh = to.h - from.h,
    dz = to.z - from.z,
    l = Math.hypot(dx, dh, dz) || 1;
  aim().orbs.push({
    x: from.x,
    h: from.h,
    z: from.z - 0.4,
    vx: (dx / l) * speed,
    vh: (dh / l) * speed,
    vz: (dz / l) * speed,
    r: AIM.gun.r,
    damage,
    color,
  });
  tone(620, 0.05, 'square', 0.02, 420);
}
/** the hero's body at its plane: what crosses it there hits */
const onBody = (p: AimPoint) => Math.abs(p.x - BODY.x) < 0.55 && p.h > -0.45 && p.h < 0.85;

// ── the hero ───────────────────────────────────────────────────────────────────────────────────────────────────

/** the hero takes `damage` from its health; false when it falls (the run is over) */
function hurt(damage: number): boolean {
  const a = aim();
  if (runHero().inv > 0 || a.hp <= 0) return true;
  a.hp = Math.max(0, a.hp - damage);
  a.hurt = 0.45;
  run().combo = 0;
  run().comboTimer = 0;
  G.shake = Math.max(G.shake, 9);
  present.hurt();
  boom(true);
  if (navigator.vibrate) navigator.vibrate(30);
  if (a.hp > 0) return true;
  runHero().hp = 0;
  run().heroHealth[activeHeroId()].fallen = true;
  present.label(HEROES[activeHeroId()].name + ' 전투불능', W / 2, AIM.hero.top - 40, '#ffac96', 20);
  sceneFlow.go('result', false);
  return false;
}
/** one basic shot's damage, with 치명타 (as the stage's, systems/hero-effects.ts critical; its number shows it) */
function shotDamage(): { damage: number; crit?: boolean } {
  const base = heroAttack() * (1 + attackBonus()),
    chance = factor('critChance');
  if (chance <= 0 || (chance < 1 && rnd(0, 1) >= chance)) return { damage: base };
  return { damage: base * (2 + factor('critDamage')), crit: true };
}
function fire(a: AimState) {
  const m = muzzle(),
    lock = a.lock,
    to = lock ?? onRay(a.rx, a.ry, AIM.shot.far),
    dx = to.x - m.x,
    dh = to.h - m.h,
    dz = to.z - m.z,
    l = Math.hypot(dx, dh, dz) || 1,
    v = AIM.shot.speed;
  a.shots.push({
    ...m,
    vx: (dx / l) * v,
    vh: (dh / l) * v,
    vz: (dz / l) * v,
    ...shotDamage(),
    target: lock,
    life: 1.2,
  });
  a.muzzle = 0.08;
  runHero().muzzle = 0.08;
}

// ── the step ───────────────────────────────────────────────────────────────────────────────────────────────────

/** 조준전's step (app/loop.ts, in place of the stage's); false when the run was left */
export function updateAim(dt: number): boolean {
  const a = aim(),
    still = run().timeStop > 0;
  a.travel += dt * (run().phase === 'boss' ? 3 : 6);
  a.hurt = Math.max(0, a.hurt - dt);
  a.muzzle = Math.max(0, a.muzzle - dt);
  a.trail = a.trail > a.hp && a.hurt <= 0.2 ? Math.max(a.hp, a.trail - dt * a.maxHp * 0.6) : Math.max(a.trail, a.hp);
  steer(a, dt);
  a.lock = underAim(a);
  // the basic attack on its clock (as the stage's: BASELINE.fireInterval, 공격 속도 factor)
  const fighting = run().phase === 'flight' || run().phase === 'boss';
  a.fire -= dt;
  if (a.fire <= 0 && fighting) {
    fire(a);
    a.fire += BASELINE.fireInterval * (1 - factor('fireRatePct'));
  } else if (a.fire < 0) a.fire = 0;
  updateVolley(a, dt);
  if (!updateShots(a, dt)) return false;
  if (!still) {
    if (!updateFoes(a, dt)) return false;
    if (!updateOrbs(a, dt)) return false;
    if (a.boss && !updateBoss(a, a.boss, dt)) return false;
  }
  a.foes = a.foes.filter(e => !e.dead);
  a.orbs = a.orbs.filter(o => !o.dead);
  a.shots = a.shots.filter(s => !s.dead);
  return updatePhaseAim(a, dt, still);
}

/** the waves, then the boss's warning, the boss, the clear */
function updatePhaseAim(a: AimState, dt: number, still: boolean): boolean {
  const r = run();
  if (r.phase === 'flight') {
    if (still) return true;
    r.stageTime += dt;
    if (a.wave < AIM.waves) {
      a.waveIn -= dt;
      // the next wave when its time comes, or a breath (AIM.rest) after the field is clear
      if (a.wave > 0 && !a.foes.length) a.waveIn = Math.min(a.waveIn, AIM.rest);
      if (a.waveIn <= 0) {
        spawnWave();
        a.waveIn = AIM.every(a.wave) * aimRole(a.wave).time;
      }
    } else if (!a.foes.length) {
      r.phase = 'warning';
      r.phaseTimer = 2;
      present.bossIntro({ type: region().type, life: 2, name: region().boss, color: region().color });
      tone(130, 0.5, 'sawtooth', 0.1, 80);
    }
  } else if (r.phase === 'warning') {
    r.phaseTimer -= dt;
    if (r.phaseTimer <= 0) {
      r.phase = 'boss';
      const hp = Math.round((AIM.boss.seconds * TUNE.attack) / BASELINE.fireInterval);
      a.boss = {
        x: 0,
        h: 3.4,
        z: 46,
        hp,
        maxHp: hp,
        r: AIM.boss.look * 0.4,
        t: 0,
        action: 'enter',
        timer: 0,
        next: 0,
        rain: 0,
        rainIn: 0,
        taken: 0,
        flash: 0,
      };
    }
  } else if (r.phase === 'clear') {
    r.phaseTimer -= dt;
    if (r.phaseTimer <= 0) {
      sceneFlow.done('stage');
      return false;
    }
  }
  return true;
}

function updateFoes(a: AimState, dt: number): boolean {
  for (const e of a.foes) {
    if (e.dead) continue;
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    if (e.dive === 'go') {
      // the dive: straight at the hero's chest
      const dx = BODY.x - e.x,
        dh = BODY.h - e.h,
        dz = BODY.z - e.z,
        l = Math.hypot(dx, dh, dz) || 1,
        v = AIM.dive.speed * dt;
      e.x += (dx / l) * v;
      e.h += (dh / l) * v;
      e.z += (dz / l) * v;
    } else {
      if (e.dive) {
        // holding far away, then one after another shaking and diving
        e.z = Math.max(AIM.dive.at, e.z - e.v * dt);
        if (e.z <= AIM.dive.at) {
          e.diveT = (e.diveT ?? 0) + dt;
          if (e.dive === 'hold' && e.diveT >= AIM.dive.hold + e.i * AIM.dive.gap) {
            e.dive = 'windup';
            e.diveT = 0;
          } else if (e.dive === 'windup' && e.diveT >= AIM.dive.windup) e.dive = 'go';
        }
      } else e.z -= e.v * dt;
      const at = onScreen(place(e, e.t), e.z),
        // nearer than AIM.bendZ it bends toward the hero
        b = clamp((AIM.bendZ - e.z) / (AIM.bendZ - AIM.hitZ), 0, 1) ** 1.4;
      e.x = at.x + (BODY.x - at.x) * b;
      e.h = at.h + (BODY.h - at.h) * b;
    }
    // a shooter: in range, it waits its delay, glows, fires
    if (e.gun !== undefined && e.z < AIM.gun.from && e.z > AIM.gun.until) {
      if (e.glow === undefined) {
        e.gun -= dt;
        if (e.gun <= 0) e.glow = AIM.gun.charge;
      } else {
        e.glow -= dt;
        if (e.glow <= 0) {
          fireOrb(e, BAT_COLORS[e.rank], AIM.damage.orb);
          e.gun = e.glow = undefined;
        }
      }
    }
    // the 정예: a fan at the hero every few seconds
    if (e.champion !== undefined && e.z > AIM.gun.until) {
      e.champion -= dt;
      if (e.champion <= 0) {
        e.champion = AIM.champion.every;
        const c = AIM.champion;
        for (let k = 0; k < c.fan; k++)
          fireOrb(e, '#ff9ad5', AIM.damage.orb, AIM.gun.speed, (k - (c.fan - 1) / 2) * c.spread);
      }
    }
    if (e.z <= AIM.hitZ) {
      e.dead = true;
      const p = aimProject(e.x, e.h, e.z);
      present.burst(p.x, p.y, BAT_COLORS[e.rank], 14, 260);
      const d = AIM.damage,
        damage = e.champion !== undefined ? d.champion : e.dive ? d.dive : e.fodder ? d.fodder : d.contact;
      if (!hurt(damage)) return false;
    }
  }
  return true;
}

function updateOrbs(a: AimState, dt: number): boolean {
  for (const o of a.orbs) {
    if (o.dead) continue;
    o.x += o.vx * dt;
    o.h += o.vh * dt;
    o.z += o.vz * dt;
    if (o.z <= BODY.z) {
      o.dead = true;
      if (onBody(o)) {
        const p = aimProject(o.x, o.h, Math.max(o.z, 0.5));
        present.burst(p.x, p.y, o.color, 10, 200);
        if (!hurt(o.damage)) return false;
      }
    }
  }
  return true;
}

/** the closest a segment p→q comes to c */
function segDist(p: AimPoint, q: AimPoint, c: AimPoint) {
  const ux = q.x - p.x,
    uh = q.h - p.h,
    uz = q.z - p.z,
    l2 = ux * ux + uh * uh + uz * uz || 1,
    t = clamp(((c.x - p.x) * ux + (c.h - p.h) * uh + (c.z - p.z) * uz) / l2, 0, 1);
  return Math.hypot(p.x + ux * t - c.x, p.h + uh * t - c.h, p.z + uz * t - c.z);
}
function updateShots(a: AimState, dt: number): boolean {
  for (const s of a.shots) {
    if (s.dead) continue;
    s.life -= dt;
    // after what it was aimed at, while that lives (a sword turns toward it; a basic shot goes straight at it)
    const t = s.target && !s.target.dead ? s.target : undefined;
    if (t) {
      const dx = t.x - s.x,
        dh = t.h - s.h,
        dz = t.z - s.z,
        l = Math.hypot(dx, dh, dz) || 1,
        v = s.sword ? 34 : AIM.shot.speed;
      if (s.sword) {
        const f = 1 - Math.exp(-dt * 7);
        s.vx += ((dx / l) * v - s.vx) * f;
        s.vh += ((dh / l) * v - s.vh) * f;
        s.vz += ((dz / l) * v - s.vz) * f;
      } else {
        s.vx = (dx / l) * v;
        s.vh = (dh / l) * v;
        s.vz = (dz / l) * v;
      }
    }
    const from = { x: s.x, h: s.h, z: s.z };
    s.x += s.vx * dt;
    s.h += s.vh * dt;
    s.z += s.vz * dt;
    if (s.life <= 0 || s.z > AIM.spawnZ + 12 || s.z < 0.5) {
      s.dead = true;
      continue;
    }
    // what it meets first on its way this step
    for (const o of a.orbs)
      if (!o.dead && segDist(from, s, o) < o.r + AIM.shot.r) {
        o.dead = s.dead = true;
        addScore(20);
        const p = aimProject(o.x, o.h, o.z);
        present.burst(p.x, p.y, '#ffd38a', 8, 160);
        break;
      }
    if (s.dead) continue;
    for (const e of a.foes)
      if (!e.dead && segDist(from, s, e) < e.r + AIM.shot.r) {
        s.dead = true;
        hitFoe(e, s.damage, s.crit);
        break;
      }
    if (s.dead) continue;
    const b = a.boss;
    if (b && !b.dead && b.action !== 'enter' && segDist(from, s, b) < b.r + AIM.shot.r) {
      s.dead = true;
      if (!hitBoss(a, b, s.damage, s.crit)) return false;
    }
  }
  return true;
}

function hitFoe(e: AimFoe, damage: number, crit = false) {
  e.hp -= damage;
  e.flash = 0.07;
  const p = aimProject(e.x, e.h, e.z);
  present.damage(e, p.x, p.y - (AIM.look / 2) * p.s - 4, damage, crit, true);
  present.burst(p.x, p.y, '#fff4d0', 3, 90);
  if (e.hp <= 0) killFoe(e, p);
}
function killFoe(e: AimFoe, p = aimProject(e.x, e.h, e.z)) {
  if (e.dead) return;
  e.dead = true;
  const r = run();
  r.kills++;
  r.combo++;
  r.comboTimer = 2;
  const big = e.champion !== undefined;
  addScore(killScore(e.rank) * (big ? 5 : 1) * comboMult(r.combo));
  r.coins += coinsForKill() * (big ? 5 : 1);
  present.burst(p.x, p.y, BAT_COLORS[e.rank], big ? 40 : 16, big ? 320 : 220);
  present.ring(p.x, p.y, BAT_COLORS[e.rank], 4, Math.max(26, e.r * p.s * 1.6), 0.3);
  if (big) {
    G.shake = Math.max(G.shake, 8);
    present.label('정예 격추', p.x, p.y - 30, '#ff9ad5', 22);
  }
  if (G.time - G.lastBoom > 0.055 || big) {
    boom(big);
    G.lastBoom = G.time;
  }
}

// ── the boss ───────────────────────────────────────────────────────────────────────────────────────────────────

const BOSS_CYCLE = ['fan', 'rain', 'summon', 'charge'] as const;
/** a hit on the boss; false when that ends the run's step (it was beaten: the clear) */
function hitBoss(a: AimState, b: AimBoss, damage: number, crit = false): boolean {
  const d = damage * (b.action === 'exposed' ? AIM.boss.exposed : 1);
  b.hp -= d;
  {
    const p = aimProject(b.x, b.h, b.z);
    present.damage(b, p.x, p.y - b.r * p.s - 6, d, crit, true);
  }
  b.flash = 0.06;
  if (b.action === 'windup') b.taken += d;
  if (b.hp > 0) return true;
  b.dead = true;
  addScore(bossScore(run().stage));
  run().cleared++;
  const p = aimProject(b.x, b.h, b.z);
  present.burst(p.x, p.y, region().color, 65, 330);
  present.ring(p.x, p.y, region().color, 8, 300, 1);
  G.shake = 14;
  G.flash = 0.24;
  boom(true);
  // the field is emptied and the clear stamped (as the stage's, systems/stage-phases.ts)
  a.orbs = [];
  for (const e of a.foes) e.dead = true;
  run().phase = 'clear';
  run().phaseTimer = 2.4;
  runHero().inv = 4;
  present.stageClear({ boss: region().boss, stage: run().stage, next: '', color: region().color, total: 2.4 });
  chime();
  return true;
}
function updateBoss(a: AimState, b: AimBoss, dt: number): boolean {
  if (b.dead) return true;
  const c = AIM.boss;
  b.t += dt;
  b.flash = Math.max(0, b.flash - dt);
  b.timer -= dt;
  const sway = () => {
    b.x += (3 * Math.sin(b.t * 0.45) - b.x) * (1 - Math.exp(-dt * 3));
    b.h += (3.4 + 0.6 * Math.sin(b.t * 0.9) - b.h) * (1 - Math.exp(-dt * 3));
  };
  // a rain of shots goes on whatever it does
  if (b.rain > 0 && b.action !== 'charge') {
    b.rainIn -= dt;
    if (b.rainIn <= 0) {
      b.rain--;
      b.rainIn = c.rainGap;
      fireOrb(b, '#c49bff', AIM.damage.bossOrb, AIM.gun.speed * 1.1, rnd(-0.35, 0.35));
    }
  }
  switch (b.action) {
    case 'enter':
      b.z += (c.z - b.z) * (1 - Math.exp(-dt * 2.2));
      if (b.z < c.z + 0.4) ((b.action = 'idle'), (b.timer = c.gap * 0.6));
      break;
    case 'idle':
      sway();
      if (b.timer <= 0) {
        const kind = BOSS_CYCLE[b.next++ % BOSS_CYCLE.length];
        b.timer = c.gap;
        if (kind === 'fan')
          for (let k = 0; k < c.fan; k++)
            fireOrb(b, '#c49bff', AIM.damage.bossOrb, AIM.gun.speed, (k - (c.fan - 1) / 2) * 0.45);
        else if (kind === 'rain') ((b.rain = c.rain), (b.rainIn = 0));
        else if (kind === 'summon') {
          for (let i = 0; i < c.summon; i++) {
            const e = newFoe('v', i, c.summon, AIM.waves, AIM.tier(AIM.waves), { cx: b.x, ch: b.h, v: 7 });
            const at = onScreen(place(e, 0), b.z - 1);
            Object.assign(e, { x: at.x, h: at.h, z: b.z - 1 + at.dz });
            a.foes.push(e);
          }
          tone(300, 0.3, 'sawtooth', 0.06, 180);
        } else {
          b.action = 'windup';
          b.timer = c.windup;
          b.taken = 0;
          tone(110, 0.6, 'sawtooth', 0.09, 70);
        }
      }
      break;
    case 'windup':
      // dealing `breakShare` of its health while it winds up breaks the charge: 빈틈
      if (b.taken >= c.breakShare * b.maxHp) {
        b.action = 'exposed';
        b.timer = c.exposedSeconds;
        const p = aimProject(b.x, b.h, b.z);
        present.label('빈틈!', p.x, p.y - 60, '#ffe08a', 26);
        present.ring(p.x, p.y, '#ffe08a', 10, 160, 0.5);
        chime();
      } else if (b.timer <= 0) ((b.action = 'charge'), (b.timer = c.chargeSeconds));
      break;
    case 'charge':
      b.z = c.z - (c.z - AIM.hitZ) * (1 - Math.max(0, b.timer) / c.chargeSeconds);
      b.x += (BODY.x - b.x) * (1 - Math.exp(-dt * 8));
      b.h += (BODY.h + 1.2 - b.h) * (1 - Math.exp(-dt * 8));
      if (b.timer <= 0) {
        b.action = 'return';
        b.timer = 1.1;
        if (!hurt(AIM.damage.charge)) return false;
      }
      break;
    case 'return':
      b.z += (c.z - b.z) * (1 - Math.exp(-dt * 3));
      sway();
      if (b.timer <= 0) ((b.action = 'idle'), (b.timer = c.gap));
      break;
    case 'exposed':
      b.z += (c.z + 2 - b.z) * (1 - Math.exp(-dt * 2));
      if (b.timer <= 0) ((b.action = 'idle'), (b.timer = c.gap * 0.5));
      break;
  }
  return true;
}

// ── 필살기 ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** the hero's 필살기 in 조준전 (systems/combat.ts blast, after its cut-in) */
export function aimBlast(kind: BlastKind) {
  const a = aim();
  if (kind === 'clear') {
    // 멸절: every enemy and enemy shot is gone, the boss takes a big hit
    const before = run().kills;
    run().blasting = true;
    for (const e of a.foes) killFoe(e);
    run().blasting = false;
    for (const o of a.orbs) {
      o.dead = true;
      const p = aimProject(o.x, o.h, o.z);
      present.burst(p.x, p.y, '#ffd38a', 6, 140);
    }
    if (a.boss && !a.boss.dead && a.boss.action !== 'enter') hitBoss(a, a.boss, TUNE.attack * TUNE.blastBoss);
    const killed = run().kills - before;
    if (killed > 0) present.label(killed + '명 처치', W / 2, 300, '#7fe6cf', 24, 0.95);
    present.ring(W / 2, 520, '#abfff0', 20, 950, 0.65);
    present.burst(W / 2, 520, '#beffeb', 24, 380);
    runHero().inv = Math.max(runHero().inv, 1.5);
    G.shake = 10;
    G.flash = 0.2;
    boom(true);
  } else if (kind === 'timestop') {
    run().timeStop = TIME_STOP_SECONDS;
    present.ring(W / 2, 520, '#c9d8ff', 20, 950, 0.7);
    G.flash = 0.15;
    tone(220, 0.5, 'sine', 0.12, 110);
  } else if (kind === 'gold') {
    run().coins += GOLD_RAIN;
    chime();
  } else {
    run().volley = VOLLEY.seconds;
    run().volleyTimer = 0;
    present.ring(W / 2, 520, HEROES[activeHeroId()].color, 14, 260, 0.45);
    tone(660, 0.2, 'triangle', 0.1, 990);
  }
}
/** 유도 다발: swords from the hero at the enemies in turn, each one basic shot's power */
function updateVolley(a: AimState, dt: number) {
  const r = run();
  if (!(r.volley > 0)) return;
  r.volley -= dt;
  r.volleyTimer -= dt;
  while (r.volleyTimer <= 0 && r.volley > -dt) {
    r.volleyTimer += 1 / VOLLEY.perSecond;
    const live: (AimFoe | AimBoss)[] = a.foes.filter(e => !e.dead && e.z < AIM.spawnZ + 4);
    if (a.boss && !a.boss.dead && a.boss.action !== 'enter') live.push(a.boss);
    if (!live.length) continue;
    const target = live[a.volleyNext++ % live.length],
      m = muzzle(),
      side = a.volleyNext % 2 ? 1 : -1;
    a.shots.push({
      ...m,
      vx: side * rnd(6, 12),
      vh: rnd(4, 9),
      vz: 14,
      damage: heroAttack() * (1 + attackBonus()),
      target,
      sword: true,
      life: 2.5,
    });
  }
}
