import { drawRiftUI } from './rift-ui';
import { drawAim } from './aim-view';
import { aimOn } from '../systems/aim';
import { drawEffects } from '../fx/runner';
import { run, runHero } from '../core/run';
import type { Foe } from '../core/state-types';
import { FX } from './fx-state';
import { BOSS_LOOK } from '../core/view';
import { HAZARD_KINDS } from '../data/hazard-kinds';
import { hazardFace } from '../systems/plane';
import { drawHitboxes } from './debug-hitbox';
import { drawSkillAnimations } from '../render/skill-animation';
import { drawCallouts } from './callout';
import { drawBossIntro, drawSpectacle } from './spectacle';
import { drawHeroEffect } from './hero-effects';
import { G } from '../core/context';
import { H, W, ctx, reduced } from '../core/dom';
import { clamp, fxRnd } from '../core/math';
import { drawEnemy, drawEnemyAura, drawFieldHero } from './actors';
import { drawCrystalAura, drawCrystalFlights, drawCrystalMark } from './crystal-art';
import { drawBoxFly, drawEliteAura, drawEliteBar } from './elite-art';
import { drawBanner, drawBossRoads, drawBossWarnings } from './boss-ui';
import { drawBossTrails, drawExtraFX, drawFinisher, drawPaintedFX, drawSkillFX } from './fx';
import { drawFieldHazard, drawHeroShots, drawPickup } from './projectiles';
import { drawShotSparkles } from './shot-sparkle';
import { drawDamage } from './damage-numbers';
import { roundRect } from './util';
import { background, drawFootprints } from './world';
import {
  atAir,
  atHero,
  atPickup,
  atReach,
  atWorld,
  drawRoad,
  farFirst,
  perspectiveOn,
  project,
  projectBackground,
  worldVerticalBand,
  worldVerticalLine,
} from './perspective';

export function draw() {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (G.shake > 0 && !reduced) ctx.translate(fxRnd(-G.shake, G.shake), fxRnd(-G.shake, G.shake));
  // 조준전: its own field in depth (render/aim-view.ts), then the same overlays
  if (G.state && aimOn() && G.mode !== 'title' && G.mode !== 'loading') {
    drawAim();
    drawOverlays(false);
    ctx.restore();
    return;
  }
  background();
  // 원근 시점 테스트 (render/perspective.ts): the flat background laid back in perspective; objects below are drawn
  // through atWorld, which does nothing in the top view
  projectBackground();
  if (!G.state || G.mode === 'title' || G.mode === 'loading') {
    ctx.restore();
    return;
  }
  // (원근: the warning roads lie on the field, under every enemy, the boss and the hero; the user, 2026-12-03)
  if (perspectiveOn()) {
    for (const h of G.hazards)
      if (h.warn > 0 && HAZARD_KINDS[h.kind].warning === 'road')
        drawRoad(h.x - hazardFace(h).edge, h.x + hazardFace(h).edge, '#ff4a3a', 0.75 + Math.sin(h.warn * 18) * 0.25);
    drawBossRoads();
  }
  drawFootprints();
  drawBossTrails();

  // far first, so that in perspective the near enemies hide the ones behind (the top view keeps the list's order)
  for (const e of farFirst(G.enemies)) {
    if (e.dead) continue;
    atWorld(e.x, e.y, () => drawEnemyEntry(e), e.boss ? BOSS_LOOK : 1);
  }
  drawExtraFX();
  drawPaintedFX();
  // (effects of game moments, src/fx)
  drawEffects();
  drawShotSparkles();
  drawHeroShots();
  drawSkillFX();
  for (const h of G.hazards) {
    if (h.warn > 0 && HAZARD_KINDS[h.kind].warning === 'line') {
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = '#c8f5b0';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 9]);
      worldVerticalLine(h.x);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    // (원근: drawn first, under everything, above)
    if (h.warn > 0 && perspectiveOn()) continue;
    if (h.warn > 0) {
      const alpha = 0.25 + Math.sin(h.warn * 24) * 0.12;
      ctx.fillStyle = `rgba(255,115,70,${alpha})`;
      worldVerticalBand(h.x - h.r, h.x + h.r);
      ctx.fill();
      ctx.strokeStyle = '#ffb57c';
      ctx.setLineDash([8, 10]);
      worldVerticalLine(h.x);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffe5ae';
      ctx.font = 'bold 24px Arial';
      ctx.textAlign = 'center';
      const mark = project(h.x, 190);
      ctx.fillText('!', mark.x, mark.y);
      continue;
    }
  }

  // (골드 and items: in the perspective view on the floor, hopping out of the kill, as large as the hero's things)
  for (const p of G.pickups) atPickup(p, () => drawPickup(p));
  drawBossWarnings();
  atHero(drawFieldHero);
  drawBoxFly();
  drawCrystalFlights();
  // (the clones and swords each at their own place: render/hero-effects.ts)
  drawHeroEffect();
  drawSkillAnimations();
  for (const p of FX.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    atWorld(p.x, p.y, () => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillRect(-p.r, -p.r / 2, p.r * 2.5, p.r);
      ctx.restore();
    });
  }
  ctx.globalAlpha = 1;
  for (const r of FX.rings) {
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = r.life / r.total;
    ctx.lineWidth = (3 * r.life) / r.total;
    // (원근: a ring is how far something reaches, round, facing the camera; core/view.ts)
    atReach(r.x, r.y, () => {
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r + (r.max - r.r) * (1 - r.life / r.total), 0, Math.PI * 2);
      ctx.stroke();
    });
  }
  ctx.globalAlpha = 1;
  // (a 운석 falls from the sky in the perspective view; the rest moves on the floor)
  for (const h of farFirst(G.hazards))
    if (h.warn <= 0)
      HAZARD_KINDS[h.kind].inAir ? atAir(h, () => drawFieldHazard(h)) : atWorld(h.x, h.y, () => drawFieldHazard(h));
  // 균열: health over its enemies, 전투력 over the hero, the wave under the score (render/rift-ui.ts)
  drawRiftUI();
  for (const l of FX.labels) {
    if (l.delay > 0) continue;
    ctx.globalAlpha = Math.min(1, l.life * 3);
    // (a label stays readable: moved to its projected place, not shrunk) — largest on its first frame, then it
    // settles in a tenth of a second (2026-12-09 연출 점검: impact first)
    const at = project(l.x, l.y),
      age = l.total - l.life,
      pop = reduced ? 1 : 1 + 0.65 * (1 - clamp(age / 0.1, 0, 1)) ** 3;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.font = `900 ${l.size}px Arial`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#03141c';
    ctx.strokeText(l.text, 0, 0);
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  drawDamage(false, project);
  drawOverlays(true);
  ctx.restore();
}

/** over the field: the time stop's tint, the hit boxes (debug), the callouts, the cut-in, the banner, the flash */
function drawOverlays(field: boolean) {
  // 필살기 타임 스톱: a cold tint over the field while everything stands still (fades out in its last half second)
  if ((G.state?.timeStop ?? 0) > 0) {
    ctx.fillStyle = `rgba(120,140,200,${0.16 * Math.min(1, run().timeStop / 0.5)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (field) drawHitboxes();
  drawCallouts();
  drawFinisher();
  drawSpectacle();
  drawBossIntro();
  drawBanner();
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(${runHero().hp > 0 ? '215,255,239' : '255,140,100'},${Math.min(0.45, G.flash)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

/** One enemy as before: its aura, the 결정체's aura and mark, the enemy, its health bar (the 정예 적: aura and bar). */
function drawEnemyEntry(e: Foe) {
  // (the boss coming back from far away after its charge fades in)
  if (e.boss && e.action === 'return') ctx.globalAlpha = Math.min(1, Math.max(0, (1.1 - e.timer) / 0.5));
  if (e.elite) {
    drawEliteAura(e);
    drawEnemy(e);
    drawEliteBar(e);
    return;
  }
  drawEnemyAura(e);
  if (e.crystal) drawCrystalAura(e);
  drawEnemy(e);
  if (e.crystal) drawCrystalMark(e);
  // (균열 shows its enemies' health as numbers instead, render/rift-ui.ts)
  if (!e.boss && !e.swarm && e.hp < e.maxHp) {
    ctx.fillStyle = '#061727aa';
    roundRect(e.x - 21, e.y + 34, 42, 4, 2);
    ctx.fill();
    ctx.fillStyle = e.color;
    roundRect(e.x - 21, e.y + 34, 42 * Math.max(0, e.hp / e.maxHp), 4, 2);
    ctx.fill();
  }
}
