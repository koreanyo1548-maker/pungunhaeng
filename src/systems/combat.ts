import { run, runHero } from '../core/run';
import type { Foe } from '../core/state-types';
import { present } from '../core/presentation';
import type { Hazard } from '../core/state-types';
import { bossR, enemyR } from '../core/view';
import { visualSkill } from '../core/skill-context';
import { emit } from '../core/events';
import { G } from '../core/context';
import { TUNE } from '../data/tune';
import { boom, chime, tone } from '../core/audio';
import { BR } from '../data/branches';
import { hitEnemy } from '../entities/enemies';
import { ramp } from '../core/color';
import { hasSkill } from './skill-state';
import { attackBonus, heroAttack } from './hero-effects';
import { riftDamage } from './rift';
import { activeHeroId } from './formation';
import { HEROES } from '../data/heroes';
import { BLASTS, GOLD_RAIN, TIME_STOP_SECONDS, VOLLEY } from '../data/blasts';
import type { BlastKind } from '../data/blasts';
import { rainCoins } from '../entities/pickups';
import { aimBlast, aimOn } from './aim';

const BLAST = ramp('#7fe6cf'),
  GRAZE = ramp(BR.yu.color);

/** damage scale of one basic shot: the stage, and 녹림 의적 1단계 */
/** one basic shot's damage: the fighting hero's attack (a whole number), times %-bonuses (녹림 의적 1단계, 아영); in
 *  균열 with the buffs taken (systems/rift.ts) */
export function shotPower() {
  return riftDamage(heroAttack()) * (1 + attackBonus());
}
/** each 필살기's colour on its cut-in */
const BLAST_COLORS: Record<BlastKind, string> = {
  clear: '#ffd77a',
  timestop: '#c9d8ff',
  gold: '#ffdf87',
  volley: '#8ed6cc',
};
/** 필살기 (data/blasts.ts): the hero's own; one less to use. */
export function blast() {
  if (G.mode !== 'play' || run().bombs <= 0 || ['clear', 'warning'].includes(run().phase)) return;
  run().bombs--;
  const kind: BlastKind = HEROES[activeHeroId()].blast ?? 'clear';
  // the hero's cut-in carries the 필살기's name (render/spectacle.ts): no label over the hero, no toast
  present.cutin({
    hero: activeHeroId(),
    name: BLASTS[kind].name,
    heroName: HEROES[activeHeroId()].name,
    // (유도 다발 takes the hero's colour, 2026-12-09: 벨라나's)
    color: kind === 'volley' ? HEROES[activeHeroId()].color : BLAST_COLORS[kind],
  });
  // 조준전: the same 필살기 on its own field (systems/aim.ts)
  if (aimOn()) aimBlast(kind);
  else if (kind === 'clear') clearBlast();
  else if (kind === 'timestop') {
    run().timeStop = TIME_STOP_SECONDS;
    present.ring(runHero().x, runHero().y, '#c9d8ff', 20, 950, 0.7);
    G.flash = 0.15;
    tone(220, 0.5, 'sine', 0.12, 110);
  } else if (kind === 'gold') {
    rainCoins(GOLD_RAIN);
    present.ring(runHero().x, runHero().y, '#ffdf87', 16, 700, 0.6);
    chime();
  } else {
    run().volley = VOLLEY.seconds;
    run().volleyTimer = 0;
    present.ring(runHero().x, runHero().y, HEROES[activeHeroId()].color, 14, 260, 0.45);
    tone(660, 0.2, 'triangle', 0.1, 990);
  }
  if (kind !== 'clear' || aimOn()) emit('blast', { killed: 0 });
  present.syncHUD();
}
/** 멸절: every enemy and 운석 on screen is gone, the boss takes a big hit, 1.5 s of invulnerability */
function clearBlast() {
  G.hazards = [];
  const before = run().kills;
  run().blasting = true;
  for (const e of G.enemies) hitEnemy(e, e.boss ? TUNE.attack * TUNE.blastBoss : e.hp + 1);
  run().blasting = false;
  const killed = run().kills - before;
  if (killed > 0) {
    // (after the cut-in has gone, render/spectacle.ts)
    present.label(killed + '명 처치', 240, 300, BR.gi.color, 24, 0.95);
  }
  emit('blast', { killed });
  present.skillBurst('blast', runHero().x, runHero().y - 40, 460, 0.85, '#7fe6cf');
  present.paintFX(3, runHero().x, runHero().y - 25, 270, 0.45);
  present.paintFX(3, 240, 330, 300, 0.4, 0, 0.12, 0.25);
  present.ring(runHero().x, runHero().y, '#abfff0', 20, 950, 0.65);
  present.ring(runHero().x, runHero().y, '#fff5c4', 10, 750, 0.5);
  if (!present.pfx('mana', runHero().x, runHero().y + 30, { palette: BLAST })) {
    present.impact(runHero().x, runHero().y, '#d5ffed', 130);
    present.burst(runHero().x, runHero().y, '#beffeb', 18, 320);
  }
  runHero().inv = Math.max(runHero().inv, 1.5);
  G.shake = 10;
  G.flash = 0.2;
  boom(true);
}
/** 유도 다발: while it lasts, homing swords of one basic shot's power, VOLLEY.perSecond a second, in the hero's colour. */
export function updateVolley(dt: number) {
  if (!(run().volley > 0)) return;
  run().volley -= dt;
  run().volleyTimer -= dt;
  while (run().volleyTimer <= 0 && run().volley > -dt) {
    run().volleyTimer += 1 / VOLLEY.perSecond;
    const side = (run().volleyCount = (run().volleyCount ?? 0) + 1) % 2 ? 1 : -1;
    fireShot(runHero().x + side * 14, runHero().y - 36, side * 260, D(), {
      kind: 'sword',
      homing: true,
      vy: 760,
      color: HEROES[activeHeroId()].color,
    });
  }
}

/** the damage of one basic shot; skills hit for multiples of it */
export const D = () => shotPower();
export interface ShotOptions {
  kind?: string;
  art?: string;
  color?: string;
  pierce?: boolean;
  w?: number;
  vy?: number;
  homing?: boolean;
  erase?: boolean;
}
export function fireShot(x: number, y: number, vx: number, dmg: number, o: ShotOptions = {}) {
  G.shots.push({
    x,
    y,
    prevY: y,
    vx,
    damage: dmg,
    r: 5,
    art: o.art,
    skill: visualSkill,
    kind: o.kind || 'knife',
    phase: G.time,
    color: o.color,
    pierce: o.pierce,
    w: o.w,
    vy: o.vy,
    homing: o.homing,
    erase: o.erase,
  });
}
export function fan(n: number, spread: number, dmg: number, color: string, kind = 'knife', art?: string) {
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * spread;
    fireShot(runHero().x, runHero().y - 30, Math.sin(a) * 820, dmg, { kind, art, color, vy: Math.cos(a) * 820 });
  }
}
/** Area burst is optional when the caller paints a separate swing; real hits always keep their impact cue. */
export function aoe(x: number, y: number, r: number, dmg: number, color: string, areaBurst = true) {
  for (const e of [...G.enemies]) {
    if (e.dead) continue;
    if (Math.hypot(e.x - x, e.y - y) < r + (e.boss ? bossR(40) : enemyR(e) * 0.5)) hitEnemy(e, dmg, visualSkill);
  }
  if (areaBurst && (!visualSkill || !present.skillCue(visualSkill, x, y, r * 2, true, false, true))) {
    present.paintFX(color === BR.yu.color ? 4 : 2, x, y, r * 2, 0.38, 0, 0, 0.72);
    present.ring(x, y, color, 10, r, 0.35);
  }
}
export function column(x: number, dmg: number, color: string, w = 36, art = 'generic') {
  for (const e of [...G.enemies]) {
    if (e.dead) continue;
    if (Math.abs(e.x - x) < w + (e.boss ? bossR(40) : enemyR(e) * 0.5)) hitEnemy(e, dmg, visualSkill);
  }
  const skill = visualSkill || (art === 'rain' ? 'geomu' : art === 'cheonma' ? 'art_cheonma' : undefined);
  const target = G.enemies.find(e => Math.abs(e.x - x) < w + enemyR(e) && e.y > 0);
  // How long the strike stays on screen (display only; the damage above is already done).
  const show = art === 'rain' ? 0.6 : art === 'cheonma' ? 0.55 : 0.32;
  present.strike({ x, y: target?.y ?? 280, skill, w, color, art, life: show });
  tone(180, 0.18, 'sawtooth', 0.05, 90);
}
export function clearBullets(x: number, y: number, r: number) {
  for (const h of G.hazards)
    if (!h.warn && !h.dead && Math.hypot(h.x - x, h.y - y) < r) {
      h.dead = true;
      present.burst(h.x, h.y, BR.art.color, 4, 80);
    }
}
export function graze(h: Hazard) {
  h.grazed = true;
  run().grazes++;
  const gx = (h.x + runHero().x) / 2,
    gy = (h.y + runHero().y) / 2;
  if (!present.pfx('hit', gx, gy, { palette: GRAZE })) present.burst(gx, gy, BR.yu.color, 5, 120);
  if (G.time - (run().lastGraze || -1) > 0.06) {
    tone(1500, 0.04, 'sine', 0.04, 2100);
    run().lastGraze = G.time;
  }
  emit('graze', { h, x: h.x, y: h.y });
}
export function grazeEnemy(e: Foe) {
  run().grazes++;
  const gx = (e.x + runHero().x) / 2;
  if (!present.pfx('hit', gx, runHero().y, { palette: GRAZE })) present.burst(gx, runHero().y, BR.yu.color, 5, 120);
  if (G.time - (run().lastGraze || -1) > 0.06) {
    tone(1500, 0.04, 'sine', 0.04, 2100);
    run().lastGraze = G.time;
  }
  emit('graze', { x: e.x, y: e.y, e });
}
