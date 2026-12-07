import { updateEffects } from '../fx/runner';
import type { Boss, Foe } from '../core/state-types';
import type { Impact, PaintedFx, Wreck } from './fx-state';
import { FX } from './fx-state';
import { battleChestFrame, CHEST_ORIGIN_Y } from '../core/battle-item-art';
import { updateSkillAnimations, drawSkillFrame } from '../render/skill-animation';
import { updateCrystalFlights } from './crystal-art';
import { updateContactFX, drawContactFX } from './contact-fx';
import { G } from '../core/context';
import { projectileArt, combatProjectileArt } from '../core/assets';
import { $, H, W, ctx, reduced } from '../core/dom';
import { clamp, fxRnd } from '../core/math';
import { fxRandom } from '../core/rng';
import { drawActor } from './actors';
import { drawVfxSprite } from './projectiles';
import { region } from '../systems/stage-info';
import { drawPfx, pfx, ramp, updatePfx } from './pfx';
import { atReach, atWorld, perspectiveOn, worldVerticalBand, worldVerticalLine } from './perspective';
import { BOSS_LOOK } from '../core/view';
import { updateCallouts } from './callout';

export function burst(x: number, y: number, color: string, n = 12, force = 150) {
  for (let i = 0; i < n; i++) {
    const a = fxRnd(0, Math.PI * 2),
      s = fxRnd(force * 0.2, force);
    FX.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: fxRnd(0.2, 0.55),
      max: 0.55,
      r: fxRnd(1.5, 4),
      color,
    });
  }
}
export function ring(x: number, y: number, color: string, r = 10, max = 70, life = 0.35) {
  FX.rings.push({ x, y, color, r, max, life, total: life });
}
export function label(text: string, x: number, y: number, color = '#ffe7a0', size = 18) {
  FX.labels.push({ text, x, y, color, size, life: 0.9, total: 0.9 });
}
export function impact(x: number, y: number, color: string, size = 40) {
  FX.impacts.push({ x, y, color, size, life: 0.28, total: 0.28 });
}
export function effects(dt: number) {
  updateEffects(dt);
  updateSkillAnimations(dt);
  updateCrystalFlights(dt);
  updateCallouts(dt);
  updatePaintedFX(dt);
  updateContactFX(dt);
  updatePfx(dt);
  for (const a of FX.afterimages) a.life -= dt;
  FX.afterimages = FX.afterimages.filter(a => a.life > 0);
  for (const f of FX.footprints) {
    f.life -= dt;
    f.y += dt * 185;
  }
  FX.footprints = FX.footprints.filter(f => f.life > 0);
  for (const w of FX.wrecks) {
    w.life -= dt;
    w.y += dt * 90;
    w.angle += dt * w.spin;
    if (w.boss && fxRandom() < dt * 16) {
      const c = region().color;
      if (!pfx('hit', w.x + fxRnd(-70, 70), w.y + fxRnd(-70, 70), { palette: ramp(c) })) {
        impact(w.x + fxRnd(-70, 70), w.y + fxRnd(-70, 70), c, 70);
        burst(w.x + fxRnd(-55, 55), w.y + fxRnd(-55, 55), c, 9, 180);
      }
    }
  }
  FX.wrecks = FX.wrecks.filter(w => w.life > 0);
  for (const f of FX.impacts) f.life -= dt;
  FX.impacts = FX.impacts.filter(f => f.life > 0);
  if (G.banner) {
    G.banner.life -= dt;
    if (G.banner.life <= 0) G.banner = null;
  }
  for (const p of FX.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-dt * 3);
    p.vy += dt * 55;
  }
  FX.particles = FX.particles.filter(p => p.life > 0);
  if (FX.particles.length > 650) FX.particles.splice(0, FX.particles.length - 650);
  for (const r of FX.rings) r.life -= dt;
  FX.rings = FX.rings.filter(r => r.life > 0);
  for (const l of FX.labels) {
    if (l.delay > 0) {
      l.delay -= dt;
      continue;
    }
    l.life -= dt;
    l.y -= dt * 32;
  }
  FX.labels = FX.labels.filter(l => l.life > 0);
  if (G.toastTimer > 0) {
    G.toastTimer -= dt;
    if (G.toastTimer <= 0) $('toast').classList.remove('show');
  }
}
export function drawExtraFX() {
  for (const w of FX.wrecks) atWorld(w.x, w.y, () => drawWreck(w));
  drawContactFX();
  drawPfx();
  for (const f of FX.impacts) atWorld(f.x, f.y, () => drawImpact(f));
}
/** a fallen enemy fading (원근 시점 테스트: drawn at its projected place, as an enemy) */
function drawWreck(w: Wreck) {
  {
    const t = w.life / w.total;
    ctx.save();
    ctx.globalAlpha = w.chest ? Math.min(1, t * 4) : t * 0.65;
    if (w.chest) {
      const index = reduced ? 5 : Math.min(5, 1 + Math.floor((1 - t) * 5));
      const image = battleChestFrame(index);
      if (image) ctx.drawImage(image, w.x - w.artSize / 2, w.y - w.artSize * CHEST_ORIGIN_Y, w.artSize, w.artSize);
    } else if (w.image) {
      const scale = 0.92 + t * 0.08;
      drawVfxSprite(w.image, w.x, w.y, w.artSize * scale, w.artSize * scale, w.angle);
    } else drawActor(w.type, w.x, w.y, w.size * (0.65 + t * 0.35), w.pose || 0, w.angle, 0);
    ctx.restore();
  }
}
function drawImpact(f: Impact) {
  {
    const p = 1 - f.life / f.total,
      r = f.size * (0.3 + p * 0.9);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.globalAlpha = (1 - p) ** 2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = f.color;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        rr = i % 2 ? r * 0.18 : r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff9df';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26 * (1 - p), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
export function paintFX(row: number, x: number, y: number, size: number, life = 0.35, angle = 0, delay = 0, alpha = 1) {
  if (FX.paintedFX.length >= 80) FX.paintedFX.shift();
  FX.paintedFX.push({ row, x, y, size, life, total: life, angle, delay, alpha });
}
export function updatePaintedFX(dt: number) {
  for (const f of FX.paintedFX) {
    if (f.delay > 0) f.delay -= dt;
    else f.life -= dt;
  }
  FX.paintedFX = FX.paintedFX.filter(f => f.life > 0);
  for (const f of FX.bossTrails) f.life -= dt;
  FX.bossTrails = FX.bossTrails.filter(f => f.life > 0).slice(-6);
  if (FX.bossIntro) {
    FX.bossIntro.life -= dt;
    if (FX.bossIntro.life <= 0) FX.bossIntro = null;
  }
  if (FX.finisher) {
    FX.finisher.life -= dt;
    if (FX.finisher.life <= 0) FX.finisher = null;
  }
}
export function drawPaintedFX() {
  for (const f of FX.paintedFX) if (f.delay <= 0) atWorld(f.x, f.y, () => drawPainted(f));
}
function drawPainted(f: PaintedFx) {
  {
    const age = 1 - f.life / f.total,
      index = Math.min(3, Math.floor(age * 4)),
      im = G.fxFrames[f.row]?.[index];
    if (!im) return;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    ctx.globalAlpha = f.alpha * (age > 0.7 ? (1 - age) / 0.3 : 1) * (reduced ? 0.55 : 1);
    const size = f.size * (0.8 + age * 0.3);
    ctx.drawImage(im, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
}
export function drawBossTrails() {
  for (const f of FX.bossTrails)
    atWorld(
      f.x,
      f.y,
      () => {
        ctx.save();
        ctx.globalAlpha = (f.life / f.total) * 0.26;
        drawActor(f.type, f.x, f.y, f.size, f.pose);
        ctx.restore();
      },
      BOSS_LOOK,
    );
}
export function drawBossSeal(e: Boss) {
  ctx.save();
  ctx.translate(e.x, e.y + 12);
  ctx.rotate(G.time * (e.enraged ? -0.55 : 0.2));
  ctx.strokeStyle = e.enraged ? '#ff785f' : region().color;
  ctx.globalAlpha = e.action === 'telegraph' ? 0.48 : 0.24;
  ctx.lineWidth = 2;
  const r = e.action === 'telegraph' ? 100 + Math.sin(G.time * 10) * 4 : 98;
  for (const radius of [r, r - 12]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(r - 22, -7);
    ctx.lineTo(r - 8, 0);
    ctx.lineTo(r - 22, 7);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
export function drawBossIntro() {
  if (!FX.bossIntro) return;
  const b = FX.bossIntro,
    age = b.total - b.life,
    fade = Math.min(1, age * 5, b.life * 4),
    arrive = 1 - (1 - clamp(age / 0.35, 0, 1)) ** 3;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.fillStyle = '#051711b8';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate((1 - arrive) * 120, 0);
  ctx.fillStyle = '#102822ed';
  ctx.beginPath();
  ctx.moveTo(0, 235);
  ctx.lineTo(W, 190);
  ctx.lineTo(W, 440);
  ctx.lineTo(0, 485);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = b.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 235);
  ctx.lineTo(W, 190);
  ctx.moveTo(0, 485);
  ctx.lineTo(W, 440);
  ctx.stroke();
  ctx.globalAlpha = fade * 0.9;
  drawActor(b.type, 355, 332, 250, 1);
  ctx.globalAlpha = fade;
  ctx.fillStyle = '#071d17b5';
  ctx.fillRect(15, 273, 240, 123);
  ctx.textAlign = 'left';
  ctx.fillStyle = b.color;
  ctx.font = 'bold 12px Arial';
  ctx.fillText('강적 출현', 30, 300);
  ctx.font = '900 32px Batang,serif';
  ctx.fillStyle = '#fff0c9';
  ctx.fillText(b.name, 30, 346);
  ctx.font = '12px Arial';
  ctx.fillStyle = '#d4dbcb';
  ctx.fillText('기세를 읽고, 빈틈을 베어라', 30, 378);
  ctx.restore();
  ctx.restore();
}
export function drawFinisher() {
  if (!FX.finisher || reduced) return;
  const f = FX.finisher,
    age = f.total - f.life;
  ctx.save();
  // Short diagonal finishing cut, followed by an expanding seal; never a long whiteout.
  if (age < 0.3) {
    ctx.globalAlpha = (1 - age / 0.3) * 0.8;
    ctx.strokeStyle = '#fff7d6';
    ctx.shadowColor = '#ffce84';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3 + 10 * (1 - age / 0.3);
    ctx.beginPath();
    ctx.moveTo(f.x - 320, f.y + 175);
    ctx.lineTo(f.x + 320, f.y - 175);
    ctx.stroke();
  }
  const r = 40 + age * 235;
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffdf9a';
  ctx.globalAlpha = (0.5 * f.life) / f.total;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
export function drawSkillFX() {
  // Damage is still resolved instantly along the full column; the slim trail marks its reach.
  for (const s of FX.strikes) {
    const t = s.life / s.total;
    ctx.save();
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = t * (s.art === 'rain' || s.art === 'cheonma' ? 0.4 : 0.24);
    ctx.lineWidth = 2;
    if (perspectiveOn()) {
      // (원근 시점 테스트: the column is a beam along the floor, narrowing into the distance)
      ctx.fillStyle = s.color;
      worldVerticalBand(s.x - (s.w || 18), s.x + (s.w || 18), -200, H);
      ctx.fill();
      ctx.globalAlpha = Math.min(1, t * 0.9);
      worldVerticalLine(s.x);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(s.x, 0);
      ctx.lineTo(s.x, H);
      ctx.stroke();
    }
    ctx.restore();
    const sy = s.y ?? H * 0.36;
    let drawn = false;
    // (원근: a column is how far it reaches across, core/view.ts)
    if (s.skill)
      atReach(s.x, sy, () => {
        drawn = drawSkillFrame(
          s.skill,
          reduced ? 3 : Math.min(5, 2 + Math.floor((1 - t) * 4)),
          s.x,
          sy,
          s.skill === 'geomu' ? 230 : 300,
          t,
        );
      });
    if (drawn) continue;
    if (s.art !== 'cheonma') {
      for (let i = 0; i < 4; i++) {
        const y = ((1 - t) * H * 1.6 + i * 205) % H;
        atReach(s.x, y, () =>
          drawVfxSprite(s.art === 'rain' ? combatProjectileArt[6] : projectileArt[1], s.x, y, 48, 110, Math.PI, t),
        );
      }
    } else {
      // The damage is instantaneous along this entire column: show its reach immediately.
      ctx.save();
      ctx.globalAlpha = t * 0.5;
      ctx.fillStyle = '#fff1bd';
      if (perspectiveOn()) {
        worldVerticalBand(s.x - 3, s.x + 3, -200, H);
        ctx.fill();
      } else ctx.fillRect(s.x - 3, 0, 6, H);
      ctx.restore();
      atReach(s.x, H * 0.36, () => drawVfxSprite(combatProjectileArt[7], s.x, H * 0.36, s.w * 3.2, 300, Math.PI, t));
    }
  }
}
