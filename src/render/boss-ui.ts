import { liveBoss } from '../core/state-types';
import type { Boss, BossPattern } from '../core/state-types';
import { G } from '../core/context';
import { H, W, ctx } from '../core/dom';
import { clamp } from '../core/math';
import { region } from '../systems/stage-info';
import { atReach, atWorld, centreLine, drawRoad, perspectiveOn, project, worldVerticalBand } from './perspective';
import { BOSS_LOOK } from '../core/view';
import { HERO_BODY, HERO_OUTLINE, enemyFace } from '../systems/plane';

/** Each pattern's warning (2026-12-04, docs/archive/refactor-audit.md 3단계; its rules are in entities/boss-patterns/):
 *  - `road` (원근): roads on the field, drawn under every enemy, the boss and the hero (the user, 2026-12-03);
 *  - `flat` (탑뷰): bands, arrows and marks over the field;
 *  - `whileAttacking`: it stays up during the attack too (a wall's lanes). */
interface BossWarning {
  road?(e: Boss, pulse: number): void;
  flat(e: Boss, color: string, pulse: number): void;
  whileAttacking?: boolean;
}
const BOSS_WARNINGS: Record<BossPattern, BossWarning> = {
  // 낙석: each stone's own road (the 운석's warning) shows where it lands from when the attack starts; the boss's
  // warning is its pose and its red glow (drawTelegraph)
  rockfall: { flat: () => {} },
  dive: {
    // a red road where it comes, with a centre line (the user, 2026-12-03)
    road: (e, pulse) => {
      const reach = enemyFace(e).body + HERO_BODY;
      drawRoad(e.targetX - reach, e.targetX + reach, '#ff4a3a', pulse + 0.2);
    },
    flat: (e, color, pulse) => {
      // (원근 시점 테스트: the band and its arrows at their projected places, render/perspective.ts)
      ctx.globalAlpha = pulse;
      worldVerticalBand(e.targetX - 74, e.targetX + 74, 200, H);
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.setLineDash([14, 10]);
      worldVerticalBand(e.targetX - 74, e.targetX + 74, 200, H);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let y = 260; y < 780; y += 85) {
        const yy = y + ((G.time * 100) % 85);
        atReach(e.targetX, yy, () => {
          ctx.beginPath();
          ctx.moveTo(e.targetX - 18, yy);
          ctx.lineTo(e.targetX, yy + 17);
          ctx.lineTo(e.targetX + 18, yy);
          ctx.stroke();
        });
      }
    },
  },
  lanes: {
    whileAttacking: true,
    road: (e, pulse) => {
      if (e.action !== 'telegraph') return;
      // the first wall: red roads where it is solid, the gap (as wide as the hero's picture) left clear with a green
      // centre line (entities/boss-patterns/lanes.ts)
      const gap = e.gapX ?? 240;
      drawRoad(0, gap - HERO_OUTLINE, '#ff4a3a', pulse + 0.2, false);
      drawRoad(gap + HERO_OUTLINE, W, '#ff4a3a', pulse + 0.2, false);
      centreLine(gap, '#8effd5', pulse + 0.3);
    },
    flat: (e, color, pulse) => {
      for (let lane = 0; lane < 5; lane++) {
        if (lane === e.safeLane) {
          ctx.fillStyle = '#8effd5';
          ctx.globalAlpha = 0.1;
          worldVerticalBand(lane * 96, lane * 96 + 96, 200, H);
          ctx.fill();
          ctx.globalAlpha = 0.8;
          ctx.font = 'bold 13px Arial';
          ctx.textAlign = 'center';
          const safe = project(48 + lane * 96, 575);
          ctx.fillText('안전', safe.x, safe.y);
          ctx.fillStyle = color;
          continue;
        }
        ctx.globalAlpha = pulse;
        worldVerticalBand(lane * 96 + 5, lane * 96 + 91, 200, H);
        ctx.fill();
        ctx.globalAlpha = 0.65;
        ctx.setLineDash([8, 10]);
        const a = project(lane * 96 + 48, 220),
          b = project(lane * 96 + 48, H);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    },
  },
  fan: {
    // (원근: none; the fan is read from the orbs themselves)
    flat: e => {
      ctx.globalAlpha = 0.65;
      ctx.setLineDash([10, 10]);
      const from = project(e.x, e.y + 60),
        to = project(e.targetX, e.targetY);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      atReach(e.targetX, e.targetY, () => {
        ctx.beginPath();
        ctx.arc(e.targetX, e.targetY, 26 + Math.sin(G.time * 10) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(e.targetX - 38, e.targetY);
        ctx.lineTo(e.targetX + 38, e.targetY);
        ctx.moveTo(e.targetX, e.targetY - 38);
        ctx.lineTo(e.targetX, e.targetY + 38);
        ctx.stroke();
      });
    },
  },
};
/** its warning is up: while it warns, and during the attack for a pattern that keeps it */
const warning = (e: Boss) =>
  e.action === 'telegraph' || (e.action === 'attack' && !!BOSS_WARNINGS[e.pattern].whileAttacking);

/** 원근 (docs/perspective-world.md): the warning roads on the field, drawn under everything (render/renderer.ts) */
export function drawBossRoads() {
  const e = G.enemies.find(liveBoss);
  if (!e || !perspectiveOn()) return;
  if (warning(e)) BOSS_WARNINGS[e.pattern].road?.(e, 0.55 + Math.sin(G.time * 12) * 0.25);
}
/** when each boss's current action began (render time), for the telegraph's first-frame flash */
const actionSince = new WeakMap<Boss, { action: string; at: number }>();
/** 예고 on the field (2026-12-09 연출 점검: it was words on the boss bar): the boss flashes red-white the moment it
 *  winds up, then a red glow breathes behind it until it strikes */
function drawTelegraph(e: Boss) {
  const seen = actionSince.get(e);
  if (!seen || seen.action !== e.action) actionSince.set(e, { action: e.action, at: G.time });
  if (e.action !== 'telegraph') return;
  const age = G.time - (actionSince.get(e)?.at ?? G.time);
  atWorld(
    e.x,
    e.y,
    () => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const first = Math.max(0, 1 - age / 0.14) ** 2,
        breathe = 0.45 + Math.sin(G.time * 16) * 0.15,
        r = 120 + 70 * first,
        g = ctx.createRadialGradient(e.x, e.y, 10, e.x, e.y, r);
      g.addColorStop(
        0,
        `rgba(255,${Math.round(90 + 150 * first)},${Math.round(70 + 170 * first)},${0.55 * breathe + 0.6 * first})`,
      );
      g.addColorStop(0.6, `rgba(255,40,40,${0.25 * breathe + 0.3 * first})`);
      g.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.fill();
      // a ring snaps out on the first frames
      if (age < 0.3) {
        ctx.strokeStyle = `rgba(255,120,100,${1 - age / 0.3})`;
        ctx.lineWidth = 5 * (1 - age / 0.3) + 1;
        ctx.beginPath();
        ctx.arc(e.x, e.y, 70 + 160 * (1 - (1 - age / 0.3) ** 3), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    },
    BOSS_LOOK,
  );
}
export function drawBossWarnings() {
  const e = G.enemies.find(liveBoss);
  if (!e) return;
  const color = region().color;
  drawTelegraph(e);
  // (원근: the roads are drawn under everything, drawBossRoads)
  if (perspectiveOn() && warning(e)) return;
  if (warning(e)) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    const pulse = 0.13 + Math.sin(G.time * 12) * 0.04;
    ctx.fillStyle = color;
    BOSS_WARNINGS[e.pattern].flat(e, color, pulse);
    ctx.restore();
  }
  if (e.action === 'recover') {
    ctx.save();
    ctx.strokeStyle = '#adffe5';
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 12]);
    // 빈틈: the ring on the boss as it is drawn (원근 시점 테스트: projected, at the boss's scale)
    atWorld(
      e.x,
      e.y,
      () => {
        ctx.beginPath();
        ctx.arc(e.x, e.y, 85, G.time, G.time + Math.PI * 2);
        ctx.stroke();
      },
      BOSS_LOOK,
    );
    ctx.restore();
  }
}
/** a stage banner (stage start, 정예, 운석 소나기, 장비 상자): a slanted strip that is fullest on its first frame and a
 *  title that lands large, then settles (2026-12-09 연출 점검: one word or two, no hanja, no how-to line) */
export function drawBanner() {
  if (!G.banner) return;
  const b = G.banner,
    age = b.total - b.life,
    fade = Math.min(1, b.life * 3),
    settle = clamp(age / 0.12, 0, 1),
    pop = 1 + 0.7 * (1 - settle) ** 3,
    y = 300;
  ctx.save();
  ctx.globalAlpha = fade;
  // the strip: tall on its first frame, then it narrows to its place
  const half = 46 * (1 + 0.6 * (1 - settle) ** 2),
    g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#05080f00');
  g.addColorStop(0.15, '#05080fd8');
  g.addColorStop(0.85, '#05080fd8');
  g.addColorStop(1, '#05080f00');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, y - half + 12);
  ctx.lineTo(W, y - half - 12);
  ctx.lineTo(W, y + half - 12);
  ctx.lineTo(0, y + half + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = b.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, y - half + 9);
  ctx.lineTo(W - 40, y - half - 9);
  ctx.moveTo(40, y + half + 9);
  ctx.lineTo(W - 40, y + half - 9);
  ctx.stroke();
  // the first frame's flash on the strip
  if (age < 0.1) {
    ctx.globalAlpha = fade * (1 - age / 0.1) * 0.55;
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
  ctx.globalAlpha = fade;
  ctx.textAlign = 'center';
  if (b.top) {
    ctx.fillStyle = b.color;
    ctx.font = "800 13px 'Noto Sans KR', Arial";
    ctx.fillText(b.top, 240, y - 22);
  }
  ctx.save();
  ctx.translate(240, y + (b.top ? 16 : 10));
  ctx.rotate(-0.05);
  ctx.scale(pop, pop);
  ctx.font = "900 34px 'Noto Serif KR', 'Batang', serif";
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#05060c';
  ctx.strokeText(b.title, 0, 0);
  const tg = ctx.createLinearGradient(0, -30, 0, 4);
  tg.addColorStop(0, '#fffaf0');
  tg.addColorStop(1, b.color);
  ctx.fillStyle = tg;
  ctx.fillText(b.title, 0, 0);
  ctx.restore();
  if (b.sub) {
    ctx.font = "600 12px 'Noto Sans KR', Arial";
    ctx.fillStyle = '#d5e2df';
    ctx.fillText(b.sub, 240, y + 40);
  }
  ctx.restore();
}
