// Small first-use / upgrade labels only. Repeated quest action guides are rendered elsewhere.
// Cosmetic only: no gameplay state, timers or RNG are changed.
import { run, runHero } from '../core/run';
import type { SkillId } from '../data/skills';
import { G } from '../core/context';
import { W, ctx, reduced } from '../core/dom';
import { clamp } from '../core/math';
import { BR } from '../data/branches';
import { SKILLS } from '../data/skills';

type Callout = { name: string; sub: string; color: string; seal: string; age: number; slot: number };

const LIFE = 0.8,
  SLOTS = 2;
const lastAt = new WeakMap<object, number>();
const live: Callout[] = [];

/** a free line, or with `force` the oldest one (taken over); -1 when none */
function freeSlot(force: boolean) {
  for (let slot = 0; slot < SLOTS; slot++) if (!live.some(c => c.slot === slot)) return slot;
  if (!force) return -1;
  const oldest = live.reduce((a, b) => (b.age > a.age ? b : a));
  live.splice(live.indexOf(oldest), 1);
  return oldest.slot;
}

/** A 권능 announces once per learned level. `s` is its instance in run().skills. */
export function skillCallout(s: { id: string }) {
  if (lastAt.has(s)) return;
  const slot = freeSlot(false);
  if (slot < 0) return;
  const d = SKILLS[s.id as SkillId];
  live.push({ name: d.name, sub: '', color: BR[d.br].color, seal: BR[d.br].hanja, age: 0, slot });
  lastAt.set(s, G.time);
}
/** The run's own moves and items: name, colour and seal character. */
export const ACTION_CALLOUTS = {
  blast: { name: '필살기', color: '#ffd77a', seal: '必' },
  hyper: { name: '무아지경', color: '#c5ffff', seal: '無' },
  magnet: { name: '자석', color: '#8fe3b0', seal: '磁' },
  double: { name: '점수 두 배', color: '#ffd36e', seal: '倍' },
  dual: { name: '듀얼샷', color: '#ff9a7a', seal: '雙' },
  // the heroes' own 필살기 (data/blasts.ts; 광역 is `blast`)
  timestop: { name: '타임 스톱', color: '#c9d8ff', seal: '停' },
  gold: { name: '골드 비', color: '#ffdf87', seal: '錢' },
  volley: { name: '유도 다발', color: '#8ed6cc', seal: '連' },
};
/** 필살기, 무아지경, 자석 or 점수 두 배 went off: always shown (it takes the oldest line when both are busy). */
export function actionCallout(kind: keyof typeof ACTION_CALLOUTS) {
  const a = ACTION_CALLOUTS[kind];
  live.push({ name: a.name, sub: '', color: a.color, seal: a.seal, age: 0, slot: freeSlot(true) });
}
/** After a skill is enhanced it may announce itself again at once. */
export function resetCallout(s: object) {
  lastAt.delete(s);
}
export function clearCallouts() {
  live.length = 0;
}
export function updateCallouts(dt: number) {
  if (G.mode !== 'play' || !G.player || runHero().hp <= 0) {
    live.length = 0;
    return;
  }
  for (const c of live) c.age += dt;
  for (let i = live.length - 1; i >= 0; i--) if (live[i].age >= LIFE) live.splice(i, 1);
}
export function drawCallouts() {
  for (const c of live) {
    const x = clamp(runHero().x, 112, W - 112),
      y = runHero().y - 104 - c.slot * 50,
      strike = reduced ? 1 : Math.min(1, c.age / 0.09), // slammed down like a seal, then held
      scale = 1 + (1 - strike) ** 2 * 0.08,
      alpha = Math.min(1, c.age / 0.05, (LIFE - c.age) / 0.25);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = "600 15px 'Noto Serif KR', 'Batang', 'Nanum Myeongjo', serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#040d0b';
    ctx.strokeText(c.name, -7, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.name, -7, 0);
    if (c.sub) {
      ctx.font = 'bold 12px Arial';
      ctx.lineWidth = 3;
      ctx.strokeText(c.sub, -7, 24);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(c.sub, -7, 24);
    }
    ctx.restore();
  }
}
/** Runtime inspection for the visual regression harness, never used to drive gameplay. */
export function calloutSnapshot() {
  return live.map(c => ({ name: c.name, sub: c.sub, slot: c.slot }));
}
