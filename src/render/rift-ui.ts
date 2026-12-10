// 균열's numbers on the field (2026-12-10, docs/rift-mode.md, systems/rift.ts): over each enemy its health, counting
// down as it is hit, and the buff it carries; over the hero its 전투력 (attack × shots a second, worked out, so a buff
// shows at once, with what it added); under the score the wave and the time to its charge. Display only.
import { run, runHero } from '../core/run';
import { G } from '../core/context';
import { W, ctx, reduced } from '../core/dom';
import { fmt } from '../core/math';
import { WORLD } from '../core/view';
import { project } from './perspective';
import { RIFT } from '../data/modes';
import type { RiftBuff } from '../data/modes';
import { shotPower } from '../systems/combat';
import { riftOn, riftPower } from '../systems/rift';

/** a number short enough to sit over a small enemy: 1,234 then 1.2만, 12만 */
export function shortNumber(n: number) {
  n = Math.ceil(n);
  if (n < 10000) return fmt(n);
  const man = n / 10000;
  return (man < 10 ? man.toFixed(1).replace(/\.0$/, '') : fmt(Math.floor(man))) + '만';
}
/** a buff over its carrier, short: 공격 +5, 공격 ×1.2, 공속 +15%, 갈래 +1, 관통 +1, 크기 +25% */
const BUFF_TAG: Record<RiftBuff['kind'], (v: number) => string> = {
  atkAdd: v => `공격 +${v}`,
  atkMul: v => `공격 ×${v}`,
  rateAdd: v => `공속 +${Math.round(v * 100)}%`,
  lines: v => `갈래 +${v}`,
  pierce: v => `관통 +${v}`,
  size: v => `크기 +${Math.round(v * 100)}%`,
};
const buffTag = (b: RiftBuff) => BUFF_TAG[b.kind](b.value);
/** the buffs that change the shot are told apart by colour (cyan) from those that change its numbers (green) */
const shapeBuff = (b: RiftBuff) => b.kind === 'lines' || b.kind === 'pierce' || b.kind === 'size';

function pill(x: number, y: number, text: string, size: number, fg: string, bg: string, edge: string) {
  ctx.font = `900 ${size}px Arial, sans-serif`;
  const w = ctx.measureText(text).width + size * 0.9,
    h = size + 7;
  ctx.fillStyle = bg;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.fillText(text, x, y + 1);
}

let shown = 0,
  changedAt = -9,
  gain = 0,
  /** the run shown (a new run starts from its own 전투력, with nothing added) */
  shownRun: unknown = null;
/** the hero's 전투력 in full up to 99,999 (its growth is the point), then short */
const powerText = (n: number) => (n < 100000 ? fmt(Math.round(n)) : shortNumber(n));

export function drawRiftUI() {
  if (!riftOn() || !G.state || !run().rift) return;
  const shot = shotPower();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // each enemy: a glow round a buff carrier (green, cyan for a shot buff; draining as its time to flee runs out) or the
  // 정예 (red), its buff, its health; a red mark on one about to dive
  for (const e of G.enemies) {
    if (e.dead || !e.swarm || e.y < -60) continue;
    const p = project(e.x, e.y),
      half = (e.face ?? e.size) * WORLD * p.s * 0.5,
      size = Math.round(10 + 6 * p.s),
      top = p.y - half * 0.78 - size * 0.4;
    const tint = e.champion ? '#ff7a5a' : e.buff && shapeBuff(e.buff) ? '#7fe8ff' : '#8fffb0';
    if (e.buff || e.champion) {
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(G.time * 6 + e.phase);
      ctx.globalAlpha = 0.35 + 0.3 * pulse;
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, half * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      // its time before it flees, as an arc that drains
      if (e.flee !== undefined && !e.fleeing) {
        const left = Math.max(0, e.flee) / (RIFT.flee.after + RIFT.flee.spread);
        ctx.globalAlpha = 0.95;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = e.flee < 2 ? '#ffd36a' : tint;
        ctx.beginPath();
        ctx.arc(p.x, p.y, half * 0.82 + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (e.dive && e.dive.t > 0) {
      const blink = reduced || Math.floor(G.time * 14) % 2 === 0;
      ctx.globalAlpha = blink ? 0.9 : 0.45;
      ctx.strokeStyle = '#ff4a3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, half * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const one = e.hp <= shot,
      hard = e.hp > shot * 4,
      label = e.champion ? `정예 ${shortNumber(e.hp)}` : shortNumber(e.hp);
    pill(
      p.x,
      top,
      label,
      e.champion ? size + 2 : size,
      e.champion ? '#ffe0d8' : one ? '#ffffff' : hard ? '#ffd0c8' : '#ffe3a6',
      e.champion
        ? 'rgba(130,14,26,.92)'
        : one
          ? 'rgba(18,22,44,.8)'
          : hard
            ? 'rgba(120,16,24,.88)'
            : 'rgba(110,60,10,.86)',
      e.champion ? '#ff7a5a' : one ? 'rgba(170,190,255,.55)' : hard ? '#ff6a5a' : '#ffb347',
    );
    if (e.buff) {
      ctx.font = `900 ${size}px Arial, sans-serif`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#06210f';
      const t = buffTag(e.buff),
        y = top - size - 4;
      ctx.strokeText(t, p.x, y);
      ctx.fillStyle = e.champion ? '#8fffb0' : tint;
      ctx.fillText(t, p.x, y);
    }
  }
  // over the hero: 전투력, popping when it changes, and what was added
  const power = riftPower(shot);
  if (shownRun !== G.state || run().rift!.wave === 0) {
    shownRun = G.state;
    shown = power;
    gain = 0;
    changedAt = -9;
  }
  if (power !== shown) {
    if (shown && power > shown) gain = power - shown;
    changedAt = shown ? G.time : -9;
    shown = power;
  }
  const hero = project(runHero().x, runHero().y),
    hx = hero.x,
    hy = hero.y - 78 * WORLD * hero.s,
    age = G.time - changedAt,
    pop = reduced ? 1 : 1 + 0.35 * Math.max(0, 1 - age / 0.25);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.scale(pop, pop);
  ctx.font = '900 20px Arial, sans-serif';
  const text = `⚔ ${powerText(power)}`,
    w = ctx.measureText(text).width + 28;
  const gold = ctx.createLinearGradient(0, -16, 0, 16);
  gold.addColorStop(0, '#fff1c2');
  gold.addColorStop(1, '#e0a83c');
  ctx.fillStyle = 'rgba(30,18,6,.82)';
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -16, w, 32, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = gold;
  ctx.fillText(text, 0, 1);
  ctx.restore();
  if (gain && age < 1.1) {
    ctx.globalAlpha = Math.min(1, (1.1 - age) * 3);
    ctx.font = '900 16px Arial, sans-serif';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#06210f';
    const t = `+${powerText(gain)}`,
      y = hy - 24 - age * 18;
    ctx.strokeText(t, hx + w / 2 + 6, y);
    ctx.fillStyle = '#8fffb0';
    ctx.fillText(t, hx + w / 2 + 6, y);
    ctx.globalAlpha = 1;
  }
  // under the score: the wave and the time to its charge (not in the boss fight: its bar is there)
  const r = run().rift!;
  if (run().phase === 'flight' && r.wave > 0) {
    const fight = r.state === 'fight',
      late = fight && r.timer <= 5,
      t =
        r.state === 'charge'
          ? `웨이브 ${r.wave} / ${RIFT.waves}  ·  돌격!`
          : fight
            ? `웨이브 ${r.wave} / ${RIFT.waves}  ·  ${Math.ceil(r.timer)}초`
            : `웨이브 ${r.wave} 돌파`;
    ctx.font = '800 14px Arial, sans-serif';
    const cw = ctx.measureText(t).width + 28;
    ctx.fillStyle = 'rgba(14,12,34,.62)';
    ctx.strokeStyle = late || r.state === 'charge' ? '#ff8a6e' : 'rgba(232,196,120,.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(W / 2 - cw / 2, 60, cw, 26, 13);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = late || r.state === 'charge' ? '#ffc0ae' : '#f6e7c4';
    ctx.fillText(t, W / 2, 74);
  }
  ctx.restore();
}
