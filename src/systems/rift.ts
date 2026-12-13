// 균열 (2026-12-10, docs/rift-mode.md, data/modes.ts RIFT): the roguelike mode. Ten waves, then the boss. A wave's
// formation hovers in the upper field for RIFT.waveTime seconds, moving as a whole, firing at the hero and sending
// some of itself diving at the hero; then what is left of it charges down in its formation, bending toward the hero,
// and passes. Getting through it (killing it all, or living through the charge) opens a 권능 choice, then the next
// wave comes. Some of a wave carry a buff (공격력 +n or ×n, 공격 속도 +n%), at the back
// and ends of the formation, and flee after a few seconds: killing one gives it to the hero for the rest of the run.
// The enemies keep up with the buffs: each wave's health and attack (and the boss's health) grow with what the buffs
// have made of the hero, at RIFT.follow (105%). No level or gear counts (app/flow.ts start), health is 1, and nothing
// drops. Gameplay random only (core/rng.ts);
// never called outside 균열.
import { run, runHero } from '../core/run';
import { G } from '../core/context';
import { W } from '../core/dom';
import { clamp, rnd } from '../core/math';
import { random } from '../core/rng';
import { present } from '../core/presentation';
import { chime, tone } from '../core/audio';
import type { Enemy, RiftState } from '../core/state-types';
import { RIFT } from '../data/modes';
import type { RiftBuff, SwarmKind } from '../data/modes';
import { RANKS } from '../data/enemies';
import { BASELINE } from '../data/baseline';
import { BAT_DRAW_SIZE } from '../core/slime-battle-art';
import { fireAt } from './raid';
import { setPhase } from './stage-phases';
import { announce } from '../ui/hud';
import { region } from './stage-info';
import { attackBonus, heroAttack } from './hero-effects';

/** the run is a 균열 */
export const riftOn = () => G.state?.mode === 'rift';
const rift = (): RiftState => run().rift!;

/** A new 균열 run's state (app/flow.ts start). */
export function createRift(): RiftState {
  return {
    wave: 0,
    state: 'gap',
    timer: RIFT.firstGap,
    cleared: 0,
    add: 0,
    mul: 1,
    rate: 1,
    scale: 1,
    shotIn: 0,
    diveIn: 0,
    form: { kind: 'block', t: 0, cx: W / 2, cy: 215, dir: 1, half: 0 },
  };
}

// ---- the hero's growth

/** attack speed: times the base, up to RIFT.rateCap (1 outside 균열) */
export const riftRate = () => (riftOn() ? Math.min(RIFT.rateCap, rift().rate) : 1);
/** a basic shot's damage from the hero's attack (`attack`): the buffs added and multiplied, and attack speed past its
 *  cap turned into damage (the attack itself outside 균열) */
export function riftDamage(attack: number) {
  if (!riftOn()) return attack;
  const r = rift();
  return (attack + r.add) * r.mul * Math.max(1, r.rate / RIFT.rateCap);
}
/** 전투력, the number over the hero's head: a basic shot's damage times shots a second. Not measured, worked out,
 *  so a buff shows at once (2026-12-10 사용자: "그냥 전투력 개념 ... 버프적 잡고 체감 바로 주는 용도"). */
export function riftPower(shot: number) {
  return Math.round((shot * riftRate()) / BASELINE.fireInterval);
}
/** a basic shot of the hero without the buffs */
const plainShot = () => heroAttack() * (1 + attackBonus());
/** How strong the enemies are made now: the buffs have made the hero's 전투력 G times what it was (1 with none:
 *  attack added and multiplied, times attack speed, its overflow included); the enemies 1 + RIFT.follow × (G − 1). */
export function riftScale() {
  const r = rift(),
    a = heroAttack(),
    g = ((a + r.add) / a) * r.mul * r.rate;
  return Math.max(1, 1 + RIFT.follow * (g - 1));
}
/** the wave's gaps between shots and dives, times this (smaller as its scale grows: RIFT.threat) */
const pace = (r: RiftState) => Math.max(RIFT.threat.floor, RIFT.threat.per ** Math.log2(r.scale));
/** the 균열 boss's health (systems/stage-info.ts bossHealth): RIFT.bossSeconds of the plain basic attack, scaled */
export function riftBossHealth() {
  return Math.round(((RIFT.bossSeconds * plainShot()) / BASELINE.fireInterval) * riftScale());
}
/** a buff's words: "공격력 +5", "공격력 ×1.2", "공격 속도 +15%" */
export function buffText(b: RiftBuff) {
  if (b.kind === 'atkAdd') return `공격력 +${b.value}`;
  if (b.kind === 'atkMul') return `공격력 ×${b.value}`;
  return `공격 속도 +${Math.round(b.value * 100)}%`;
}
/** a buff carrier was killed: the hero keeps its buff for the rest of the run */
export function takeBuff(e: { x: number; y: number; buff?: RiftBuff }) {
  const b = e.buff;
  if (!b) return;
  const r = rift();
  if (b.kind === 'atkAdd') r.add += b.value;
  else if (b.kind === 'atkMul') r.mul *= b.value;
  else r.rate += b.value;
  const color = '#8fffb0';
  present.label(buffText(b), runHero().x, runHero().y - 150, color, 22);
  present.ring(runHero().x, runHero().y - 40, color, 12, 120, 0.4);
  present.label(buffText(b), e.x, e.y - 20, color, 15);
  tone(980, 0.12, 'triangle', 0.1, 1480);
}

// ---- the waves

/** one step of the flight phase in 균열 (systems/stage-phases.ts, in place of the stage's rows and 운석) */
export function updateRift(dt: number) {
  const r = rift();
  if (r.state === 'gap') {
    r.timer -= dt;
    if (r.timer > 0) return;
    if (r.wave >= RIFT.waves) {
      r.state = 'boss';
      setPhase('warning');
      return;
    }
    spawnWave(r);
    return;
  }
  if (r.state === 'boss') return;
  const f = r.form;
  f.t += dt;
  if (r.state === 'fight') {
    r.timer -= dt;
    hover(f);
    fire(r, dt);
    dive(r, dt);
    if (r.timer <= 0) charge(r);
  } else {
    // the charge: down at the wave's speed, bending toward where the hero was when it began
    f.cy += (RIFT.charge.speed(r.wave) / pace(r)) * dt;
    f.cx += (f.tx! - f.cx) * (1 - Math.exp(-dt * 1.2));
  }
  // the wave is through when none of it is left (killed, or passed by in the charge)
  if (!G.enemies.some(e => e.swarm && !e.dead)) waveDone(r);
}

/** where a formation hovers: a block slides from side to side, a V sways, a ring drifts and turns (as far to the
 *  sides as its width leaves, `f.half`; in the perspective view the far field is narrow, so the places are wide) */
function hover(f: RiftState['form']) {
  const t = f.t,
    reach = Math.max(20, W / 2 - f.half - 10);
  if (f.kind === 'block') {
    f.cx = W / 2 + f.dir * reach * Math.sin(t * 0.7);
    f.cy = 215 + 10 * Math.sin(t * 1.3);
  } else if (f.kind === 'v') {
    f.cx = W / 2 + f.dir * reach * Math.sin(t * 0.8);
    f.cy = 215 + 14 * Math.sin(t * 1.1);
  } else {
    f.cx = W / 2 + f.dir * reach * Math.sin(t * 0.5);
    f.cy = 210 + 12 * Math.sin(t * 0.9);
  }
}

/** One enemy of a 균열 wave this step: it follows its place in the formation (closely in the charge); a buff carrier
 *  flees off the top when its time is up; one broken off dives at the hero, and is gone past the bottom (systems/
 *  enemy-contacts.ts). */
export function moveSwarm(e: Enemy, dt: number) {
  const f = rift().form,
    s = e.swarm!;
  if (e.fleeing) {
    e.y -= RIFT.flee.speed * dt;
    e.x = clamp(e.x + Math.sign(s.ox || e.x - W / 2) * 90 * dt, 20, W - 20);
    if (e.y < -70) e.dead = true;
    return;
  }
  if (e.flee !== undefined && rift().state === 'fight') {
    e.flee -= dt;
    if (e.flee <= 0) {
      e.fleeing = true;
      present.label('도망!', e.x, e.y - 24, '#8fffb0', 14);
      return;
    }
  }
  if (e.dive && e.dive.t <= 0) {
    const d = RIFT.dive;
    e.dive.tx ??= clamp(runHero().x, 30, W - 30);
    e.y += d.speed(rift().wave) * dt;
    e.x += (e.dive.tx - e.x) * (1 - Math.exp(-dt * 2.6));
    return;
  }
  if (e.dive) e.dive.t -= dt;
  let ox = s.ox,
    oy = s.oy;
  if (s.rad !== undefined) {
    const a = s.a! + f.t * 0.7 * f.dir;
    ox = Math.cos(a) * s.rad;
    oy = Math.sin(a) * s.rad * 0.7;
  }
  const tx = clamp(f.cx + ox, 20, W - 20),
    ty = f.cy + oy + Math.sin(f.t * 2.2 + s.ox * 0.05) * 3,
    k = 1 - Math.exp(-dt * (rift().state === 'charge' ? 12 : 3.2));
  e.x += (tx - e.x) * k;
  e.y += (ty - e.y) * k;
  // the shake before a dive
  if (e.dive) e.x += Math.sin(G.time * 60) * 2.2;
}

/** The places of a formation of `n`, around its centre. */
function places(kind: SwarmKind, n: number): Enemy['swarm'][] {
  if (kind === 'block') {
    // (rows closer when there are many: up to 40 since 2026-12-12, its seven rows within 300 px, under the HUD)
    const cols = Math.min(6, Math.ceil(n / 2)),
      rows = Math.ceil(n / cols),
      step = rows > 1 ? Math.min(66, 300 / (rows - 1)) : 66;
    return Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / cols),
        inRow = Math.min(cols, n - row * cols),
        col = i % cols;
      return { ox: (col - (inRow - 1) / 2) * 78, oy: (row - (rows - 1) / 2) * step };
    });
  }
  if (kind === 'v') {
    // chevrons of seven (the tip and three a side), the next one behind
    return Array.from({ length: n }, (_, i) => {
      const layer = Math.floor(i / 7),
        j = i % 7,
        k = Math.ceil(j / 2),
        side = j % 2 ? -1 : 1;
      return { ox: side * k * 64, oy: 60 - k * 46 - layer * 84 };
    });
  }
  // a ring of up to 12, the rest on a ring inside it
  const outer = Math.min(12, n);
  return Array.from({ length: n }, (_, i) => {
    const inner = i >= outer,
      m = inner ? n - outer : outer,
      j = inner ? i - outer : i;
    return { ox: 0, oy: 0, a: (j / m) * Math.PI * 2 + (inner ? 0.3 : 0), rad: inner ? 85 : 165 };
  });
}

/** Wave `r.wave + 1` comes in from above: its formation, its tough ones, its buff carriers and, on a 정예 wave, its
 *  정예 at the back. */
function spawnWave(r: RiftState) {
  const w = ++r.wave,
    n = RIFT.count(w),
    open: SwarmKind[] = ['block', ...(n <= 14 ? (['v'] as const) : []), ...(n <= 20 ? (['ring'] as const) : [])],
    kind = open[Math.floor(random() * open.length)],
    dir = random() < 0.5 ? -1 : 1;
  r.state = 'fight';
  r.timer = RIFT.waveTime;
  r.scale = riftScale();
  r.shotIn = 1.2;
  r.diveIn = Math.max(RIFT.dive.min, RIFT.dive.every(w) * pace(r));
  const spots = places(kind, n),
    half = Math.max(...spots.map(s => Math.abs(s!.ox) + (s!.rad ?? 0))) + 35;
  r.form = { kind, t: 0, cx: W / 2, cy: 215, dir, half };
  hover(r.form);
  // (health: RIFT.hits plain shots, times the scale of the buffs taken so far)
  const hp = Math.max(1, Math.round(RIFT.hits(w) * plainShot() * r.scale)),
    rank = Math.min(2, Math.floor((w - 1) / 3)),
    look = RIFT.look;
  const wave: Enemy[] = spots.map((s, i) => {
    const tough = random() < RIFT.tough.share,
      k = tough ? Math.min(5, rank + 1) : rank,
      health = Math.round(hp * (tough ? RIFT.tough.mult : 1)),
      at = { x: r.form.cx + (s!.ox ?? 0), y: -70 - i * 8 };
    return {
      x: clamp(at.x, 20, W - 20),
      baseX: at.x,
      y: at.y,
      hp: health,
      maxHp: health,
      type: RANKS[k].type,
      rank: k,
      tier: k + 1,
      size: RANKS[k].size * look,
      r: RANKS[k].r * look,
      face: BAT_DRAW_SIZE * look,
      look,
      color: RANKS[k].color,
      phase: rnd(0, 6.28),
      hit: 0,
      dead: false,
      swarm: s,
    };
  });
  // the buff carriers: among the most dangerous places to reach (the back of the formation and its ends, the outer
  // ring), each its buff by weight among those open on this wave, and its time before it flees
  const reach = (e: Enemy) => {
      const s = e.swarm!;
      return (s.rad ?? 0) + Math.abs(s.ox) - s.oy;
    },
    carriers = [...wave].sort((a, b) => reach(b) - reach(a)).slice(0, Math.max(3, Math.ceil(wave.length / 2)));
  for (let c = 0; c < RIFT.carriers(w) && carriers.length; c++) {
    const e = carriers.splice(Math.floor(random() * carriers.length), 1)[0];
    e.buff = rollBuff(w);
    e.flee = RIFT.flee.after + random() * RIFT.flee.spread;
  }
  if (RIFT.champion.waves.includes(w)) {
    const c = RIFT.champion,
      health = hp * c.health,
      top = Math.min(...wave.map(e => e.swarm!.oy - (e.swarm!.rad ?? 0))) - 56;
    wave.push({
      x: W / 2,
      baseX: W / 2,
      y: -120,
      hp: health,
      maxHp: health,
      type: RANKS[3].type,
      rank: 3,
      tier: 4,
      size: RANKS[3].size * c.look,
      r: RANKS[3].r * c.look,
      face: BAT_DRAW_SIZE * c.look,
      look: c.look,
      color: '#ff8a6e',
      phase: rnd(0, 6.28),
      hit: 0,
      dead: false,
      champion: true,
      shotIn: RIFT.gun.championEvery,
      swarm: { ox: 0, oy: kind === 'ring' ? 0 : top },
      buff: { ...c.buff },
    });
  }
  G.enemies.push(...wave);
  announce(
    `WAVE ${w} / ${RIFT.waves}`,
    RIFT.champion.waves.includes(w) ? '정예 출현' : '균열의 무리',
    // (how much the buffs taken have made it stronger)
    r.scale > 1.05 ? `적 강화 ×${r.scale < 10 ? r.scale.toFixed(1) : Math.round(r.scale)}` : '',
    region().color,
    1.3,
  );
  tone(330, 0.25, 'triangle', 0.14, 660);
}
function rollBuff(w: number): RiftBuff {
  const open = RIFT.buffs.filter(b => w >= b.from),
    total = open.reduce((n, b) => n + b.weight, 0);
  let roll = random() * total;
  for (const b of open) {
    if (roll < b.weight) return { kind: b.kind, value: b.value(w) };
    roll -= b.weight;
  }
  return { kind: open[0].kind, value: open[0].value(w) };
}

/** while the wave hovers: one of it fires at the hero every few seconds (more often on later waves; fans from
 *  RIFT.gun.fanFrom); the 정예 fires fans */
function fire(r: RiftState, dt: number) {
  const hero = runHero(),
    g = RIFT.gun;
  r.shotIn -= dt;
  if (r.shotIn <= 0) {
    r.shotIn = Math.max(g.min, g.every(r.wave) * pace(r));
    const ready = G.enemies.filter(e => e.swarm && !e.dead && !e.champion && !e.dive && !e.fleeing && e.y > 20);
    if (ready.length) {
      const e = ready[Math.floor(random() * ready.length)],
        n = r.wave >= g.fanFrom ? g.fan : 1;
      for (let k = 0; k < n; k++)
        fireAt(e.x, e.y, hero.x + (k - (n - 1) / 2) * g.spread, g.speed, e.color ?? '#ff8f6e');
    }
  }
  for (const e of G.enemies) {
    if (!e.champion || e.dead || e.y < 20) continue;
    e.shotIn = (e.shotIn ?? g.championEvery) - dt;
    if (e.shotIn > 0) continue;
    e.shotIn = Math.max(g.min, g.championEvery * pace(r));
    for (let k = 0; k < g.fan; k++)
      fireAt(e.x, e.y, hero.x + (k - (g.fan - 1) / 2) * g.spread, g.speed + 20, '#ffcf6a');
  }
}

/** while the wave hovers, from RIFT.dive.from: every few seconds one of it (two from `twoFrom`; not a buff carrier or
 *  the 정예) breaks off, shakes, and dives at the hero */
function dive(r: RiftState, dt: number) {
  const d = RIFT.dive;
  if (r.wave < d.from) return;
  r.diveIn -= dt;
  if (r.diveIn > 0) return;
  r.diveIn = Math.max(d.min, d.every(r.wave) * pace(r));
  const ready = G.enemies.filter(e => e.swarm && !e.dead && !e.champion && !e.buff && !e.dive && e.y > 40);
  for (let k = 0; k < (r.wave >= d.twoFrom ? 2 : 1) && ready.length; k++) {
    const e = ready.splice(Math.floor(random() * ready.length), 1)[0];
    e.dive = { t: d.windup };
  }
}

/** the time is up: what is left of the wave comes down in its formation */
function charge(r: RiftState) {
  r.state = 'charge';
  r.form.tx = clamp(runHero().x, 120, W - 120);
  present.label('돌격!', W / 2, 250, '#ff9a7a', 30);
  tone(160, 0.35, 'sawtooth', 0.14, 90);
}

/** the wave is through: a 권능 choice opens, then the next wave (or the boss) comes */
function waveDone(r: RiftState) {
  const swept = r.state === 'fight';
  r.cleared = r.wave;
  r.state = 'gap';
  r.timer = RIFT.gap;
  present.label(swept ? `웨이브 ${r.wave} 섬멸` : `웨이브 ${r.wave} 돌파`, W / 2, 260, '#fff3b8', 24);
  chime();
  // the 권능 choice opens at the next safe step (systems/crystal.ts updateEncounter)
  const c = run().crystals;
  c.pending++;
  c.wait = 0.6;
}

/** The hero is set (app/scene-flow.ts): 균열 has no 정예 적 of the stage's (its own come in waves) and health is 1. */
export function prepareRift() {
  run().elite = undefined;
  const h = run().heroHealth[run().hero];
  h.maxHp = h.hp = 1;
}
