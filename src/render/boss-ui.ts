import { liveBoss } from '../core/state-types';
import type { Boss, BossPattern } from '../core/state-types';
import { G } from '../core/context';
import { H, W, ctx } from '../core/dom';
import { clamp } from '../core/math';
import { region } from '../systems/stage-info';
import { atReach, atWorld, centreLine, drawRoad, perspectiveOn, project, worldVerticalBand } from './perspective';
import { BOSS_LOOK } from '../core/view';
import { HERO_BODY, HERO_OUTLINE, enemyFace } from '../systems/plane';

/** Each pattern's warning (2026-12-04, docs/refactor-audit.md 3단계; its rules are in entities/boss-patterns/):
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
  // warning is its pose and the 예고 line on the boss bar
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
export function drawBossWarnings() {
  const e = G.enemies.find(liveBoss);
  if (!e) return;
  const color = region().color;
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
export function drawBanner() {
  if (!G.banner) return;
  const age = G.banner.total - G.banner.life,
    fade = Math.min(1, age * 5, G.banner.life * 3),
    arrive = 1 - Math.pow(1 - clamp(age / 0.3, 0, 1), 3);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate((1 - arrive) * -60, 0);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#051a2d00');
  g.addColorStop(0.18, '#051a2ddd');
  g.addColorStop(0.82, '#051a2ddd');
  g.addColorStop(1, '#051a2d00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 248, W, 130);
  ctx.strokeStyle = G.banner.color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(65, 248);
  ctx.lineTo(415, 248);
  ctx.moveTo(65, 378);
  ctx.lineTo(415, 378);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = G.banner.color;
  ctx.font = 'bold 13px Arial';
  ctx.fillText(G.banner.top, 240, 278);
  ctx.font = '900 30px Arial';
  ctx.fillStyle = '#fff6d8';
  ctx.fillText(G.banner.title, 240, 321);
  ctx.font = '12px Arial';
  ctx.fillStyle = '#cbe4df';
  ctx.fillText(G.banner.sub, 240, 351);
  ctx.restore();
}
