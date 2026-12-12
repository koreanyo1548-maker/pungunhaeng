import { run, runHero } from '../core/run';
import type { Foe } from '../core/state-types';
import { HEROES } from '../data/heroes';
import { FX } from './fx-state';
import { TUNE } from '../data/tune';
import { HERO_LOOK, perspectiveView } from '../core/view';
import { CHEST_ORIGIN_Y } from '../core/battle-item-art';
import { enemyArt } from './enemy-art';
import { G } from '../core/context';
import { projectileArt, propArt, rockHitArt } from '../core/assets';
import { ctx, reduced } from '../core/dom';
import { borrowedSword, heroPose } from '../entities/player';
import { drawBossSeal } from './fx';
import { blade, drawVfxSprite } from './projectiles';
import { enemyFrameIndex } from './util';
import { movementTier, region, skyStage } from '../systems/stage-info';
import { activeFrames, activeHeroId } from '../systems/formation';
import { BAT_DRAW_SIZE, SLIME_HOVER_FPS } from '../core/slime-battle-art';

export function drawActor(
  type: number,
  x: number,
  y: number,
  size: number,
  pose = 0,
  angle = 0,
  hit = 0,
  sx = 1,
  sy = 1,
) {
  const im = G.enemyFrames[type]?.[pose] || G.sprite[type];
  if (!im) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(sx, sy);
  ctx.shadowColor = '#081c27';
  ctx.shadowBlur = 3;
  ctx.drawImage(im, -size / 2, -size / 2, size, size);
  if (hit > 0) {
    ctx.globalAlpha *= Math.min(0.65, (hit / 0.055) ** 2 * 0.65);
    ctx.drawImage(G.enemyWhites[type]?.[pose] || G.whiteSprite[type], -size / 2, -size / 2, size, size);
  }
  ctx.restore();
}
export function drawEnemy(e: Foe) {
  if (e.rock) {
    drawRock(e);
    return;
  }
  if (e.chest) {
    drawChest(e);
    return;
  }
  if (!e.boss) {
    const art = enemyArt(e),
      recoil = (e.recoil || 0) / 0.12;
    if (!art.image) return;
    ctx.save();
    ctx.translate(e.x, e.y - recoil * 4);
    drawVfxSprite(art.image, 0, 0, art.size);
    if (e.hit > 0 && art.white)
      drawVfxSprite(art.white, 0, 0, art.size, art.size, 0, Math.min(0.65, (e.hit / 0.055) ** 2 * 0.65));
    ctx.restore();
    return;
  }
  const flying = skyStage() && !e.boss;
  const pose = flying ? 0 : enemyFrameIndex(e),
    recoil = (e.recoil || 0) / 0.12,
    pulse = Math.sin(G.time * 4 + (e.phase || 0)),
    cast = (e.cast || 0) / 0.32;
  const angle = e.boss
    ? e.action === 'recover'
      ? pulse * 0.035
      : e.action === 'attack'
        ? Math.sin(G.time * 16) * 0.015
        : 0
    : Math.sin(G.time * 7 + e.phase) * 0.035;
  const bob = e.boss ? pulse * 2 : Math.abs(Math.sin(G.time * 10 + e.phase)) * 2;
  let sx = 1 - recoil * 0.045,
    sy = 1 + recoil * 0.035;
  if (e.boss && e.action === 'telegraph') {
    sx *= 1.015;
    sy *= 0.98;
  } else if (e.boss && e.action === 'attack') {
    sx *= 1 + cast * 0.035;
    sy *= 1 - cast * 0.025;
  }
  if (flying) {
    ctx.save();
    ctx.strokeStyle = '#a9d5eb';
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(e.x + side * 18, e.y + 18);
      ctx.quadraticCurveTo(e.x + side * 33, e.y - 5, e.x + side * 22, e.y - 55);
      ctx.stroke();
    }
    ctx.restore();
    const art = enemyArt(e),
      im = art.image;
    if (im) {
      ctx.save();
      ctx.translate(e.x, e.y + (reduced ? 0 : Math.sin(G.time * 3 + e.phase) * 2) - recoil * 4);
      ctx.rotate(reduced ? 0 : Math.sin(G.time * 2 + e.phase) * 0.018);
      ctx.scale(sx, sy);
      ctx.shadowColor = '#091c29';
      ctx.shadowBlur = 3;
      drawVfxSprite(im, 0, 0, e.size, e.size);
      if (e.hit > 0 && art.white)
        drawVfxSprite(art.white, 0, 0, e.size, e.size, 0, Math.min(0.6, (e.hit / 0.055) * 0.6));
      ctx.restore();
      return;
    }
  }
  drawActor(e.type, e.x, e.y + bob - recoil * 5, e.size, pose, angle, e.hit, sx, sy);
}
/** How far the hero's picture is lifted now (negative is up), for a picture `size` px tall: the hero's `bob`
 *  (data/heroes.ts) on the hover loop's beat, one rise and fall every 4 frames. 0 without one or with reduced motion. */
export function heroLift(size: number) {
  const bob = HEROES[activeHeroId()].bob;
  if (!bob || reduced) return 0;
  return -Math.cos((G.time * SLIME_HOVER_FPS * Math.PI) / 2) * bob * (size / 114);
}
/** the hero's picture at (x, y), HERO_LOOK times its size (`look`: 1 where the caller has scaled it already) */
export function drawHeroSprite(
  pose: number,
  x: number,
  y: number,
  angle = 0,
  alpha = 1,
  ghost = false,
  look = HERO_LOOK,
) {
  const hero = HEROES[activeHeroId()];
  if (hero.hover) pose = reduced ? 0 : Math.floor(G.time * SLIME_HOVER_FPS) % 4;
  const im = activeFrames()[pose];
  if (!im) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (ghost) {
    ctx.globalCompositeOperation = 'screen';
    ctx.filter = 'sepia(1) hue-rotate(100deg)';
  }
  if (!ghost) {
    ctx.shadowColor = '#c6fff4';
    ctx.shadowBlur = 3;
  }
  // Fixed atlas cells keep feet and body scale stable; cloth motion is painted into each frame.
  // 114 px, TUNE.sizeScale times (2026-12-01), HERO_LOOK times (2026-12-11)
  const size = 114 * TUNE.sizeScale * (hero.art.frameScale ?? 1) * look;
  ctx.drawImage(im, -size / 2, -size / 2 + heroLift(size), size, size);
  ctx.restore();
}
export function drawFieldHero() {
  if (runHero().hp <= 0) return;
  const tier = movementTier(),
    hop = tier === 1 ? Math.max(0, Math.sin(run().jumpPhase)) * 12 : 0,
    bob = tier === 0 ? Math.sin(run().runPhase * 2) * 1.5 : Math.sin(G.time * 5) * 2;
  if (!perspectiveView) {
    ctx.save();
    ctx.fillStyle = tier === 2 ? '#14364133' : '#1a322951';
    ctx.beginPath();
    ctx.ellipse(
      runHero().x,
      runHero().y + 40 * HERO_LOOK,
      (22 - hop * 0.45) * HERO_LOOK,
      (7 - hop * 0.12) * HERO_LOOK,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }
  for (const a of FX.afterimages) drawHeroSprite(a.pose, a.x, a.y, a.angle, (a.life / a.total) * 0.32, true);
  ctx.save();
  // the hero and what is drawn round it (its shadow, rings, swing) at HERO_LOOK times their size, about the hero
  ctx.translate(runHero().x, runHero().y);
  ctx.scale(HERO_LOOK, HERO_LOOK);
  ctx.translate(-runHero().x, -runHero().y);
  if (runHero().inv > 0 && run().hyper <= 0) ctx.globalAlpha = 0.6 + Math.abs(Math.sin(G.time * 20)) * 0.4;
  if (tier === 1 && !perspectiveView) {
    ctx.save();
    ctx.strokeStyle = '#e1fdd6';
    ctx.globalAlpha *= 0.36 * (1 - hop / 16);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(runHero().x, runHero().y + 39, 29, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (tier === 2) {
    ctx.save();
    ctx.strokeStyle = '#c9fff1';
    ctx.globalAlpha *= 0.5;
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(runHero().x + side * 14, runHero().y + 20);
      ctx.quadraticCurveTo(
        runHero().x + side * 27,
        runHero().y + 60,
        runHero().x + side * 12 + Math.sin(G.time * 8) * 7,
        runHero().y + 95,
      );
      ctx.stroke();
    }
    ctx.restore();
  }
  if (run().hyper > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ffdf8b';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#ffe7a1';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.ellipse(runHero().x, runHero().y, 53, 72, Math.sin(G.time * 3) * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (borrowedSword() && !HEROES[activeHeroId()].hover) {
    ctx.save();
    ctx.shadowColor = '#bff8ea';
    ctx.shadowBlur = 14;
    drawVfxSprite(projectileArt[1], runHero().x, runHero().y + 46, 50, 156, Math.PI / 2 + runHero().tilt * 0.4, 1);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= 0.35;
    ctx.strokeStyle = '#c9fff1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(runHero().x - 50, runHero().y + 46);
    ctx.lineTo(runHero().x + 50, runHero().y + 46);
    ctx.stroke();
    ctx.restore();
  }
  drawHeroSprite(
    heroPose(),
    runHero().x,
    runHero().y + bob - hop,
    runHero().tilt * (tier === 2 ? 0.65 : 1.5),
    1,
    false,
    1,
  );
  if (runHero().swing > 0 && !HEROES[activeHeroId()].hover) {
    const t = 1 - runHero().swing;
    ctx.save();
    ctx.translate(runHero().x, runHero().y - hop - 20);
    ctx.rotate(-0.5 + t * 0.9);
    ctx.globalAlpha *= runHero().swing * 0.8;
    ctx.strokeStyle = '#f8ffe2';
    ctx.shadowColor = '#7cebd1';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 43, 24, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.restore();
  }
  // Center marker keeps the hit area readable through airborne poses.
  ctx.fillStyle = '#fff7cc';
  ctx.beginPath();
  ctx.arc(runHero().x, runHero().y, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
export function drawEnemyAura(e: Foe) {
  ctx.save();
  if (!e.boss && !perspectiveView) {
    ctx.fillStyle = '#16292d44';
    ctx.beginPath();
    ctx.ellipse(
      e.x,
      e.y + (e.elite || e.chest || e.rock ? e.size : BAT_DRAW_SIZE) * 0.39,
      e.r * 0.7,
      5,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  if (movementTier() === 2 && !e.boss) {
    ctx.strokeStyle = '#b5ecde';
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + e.size * 0.39, e.r * 0.85, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (e.boss) {
    drawBossSeal(e);
  }
  if (e.boss) {
    ctx.strokeStyle = e.boss ? region().color : e.color;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 2;
    const radius = e.boss ? 82 : 43;
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + 8, radius, radius * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (e.boss) {
      for (let i = 0; i < 5; i++) {
        const a = G.time * 0.35 + i * Math.PI * 0.4;
        blade(e.x + Math.cos(a) * radius, e.y + Math.sin(a) * radius * 0.6, a + Math.PI / 2, 29, region().color);
      }
    }
  }
  ctx.restore();
}
/** A 보물상자 in a row: its own picture (core/battle-item-art.ts; there is no enemy sprite for it), a
 *  little bob, and the white flash when hit. */
function drawChest(e: Foe) {
  const art = enemyArt(e),
    w = e.size,
    h = e.size,
    recoil = (e.recoil || 0) / 0.12,
    bob = reduced ? 0 : Math.abs(Math.sin(G.time * 6 + (e.phase || 0))) * 2;
  if (!art.image) return;
  ctx.save();
  ctx.translate(e.x, e.y - bob - recoil * 4);
  ctx.shadowColor = '#081c27';
  ctx.shadowBlur = 4;
  ctx.drawImage(art.image, -w / 2, -h * CHEST_ORIGIN_Y, w, h);
  if (e.hit > 0 && art.white) {
    ctx.globalAlpha = Math.min(0.65, (e.hit / 0.055) ** 2 * 0.65);
    ctx.drawImage(art.white, -w / 2, -h * CHEST_ORIGIN_Y, w, h);
  }
  ctx.restore();
}
export function drawRock(e: Foe) {
  const index = e.baseX < 240 ? 0 : 1,
    size = (e.r + 6) * 2;
  drawVfxSprite(propArt[index], e.x, e.y, size, size, Math.sin(e.phase) * 0.06);
  if (e.hit > 0)
    drawVfxSprite(rockHitArt[index], e.x, e.y, size, size, Math.sin(e.phase) * 0.06, Math.min(0.7, e.hit / 0.055));
}
