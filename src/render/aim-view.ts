// 조준전's field (2026-12-11, systems/aim.ts, data/modes.ts AIM): the sky in depth as the approved mockup, the bats,
// the boss, the shots on both sides far first, the hero's line of fire to the aim point, the aim point, the hero large
// from behind with its health gauge over its head, and the effects (on the screen, not through the stage's view).
import { G } from '../core/context';
import { H, W, ctx, reduced } from '../core/dom';
import { clamp } from '../core/math';
import { skyBackdrop, skyScenery } from '../core/sky-art';
import { BAT_WING_FPS, SLIME_HOVER_FPS, batFrames, batWhites, slimeShot } from '../core/slime-battle-art';
import { fmt } from '../core/math';
import type { AimBoss, AimFoe, AimOrb, AimShot, AimState } from '../core/state-types';
import { AIM } from '../data/modes';
import { HEROES } from '../data/heroes';
import { MORNA_TYPE } from '../data/stages';
import { activeFrames, activeHeroId } from '../systems/formation';
import { aim, aimProject, muzzle } from '../systems/aim';
import { FX } from './fx-state';
import { roundRect } from './util';
import { heroLift } from './actors';
import { heroShot } from './projectiles';
import { drawGallery } from './aim-gallery';
import { drawDamage } from './damage-numbers';

/** clouds of the cloud sea: across, how far along their loop, which picture, how large */
const CLOUDS = Array.from({ length: 12 }, (_, i) => ({
  x: [-7, 6, -2, 8, -9, 4, -5, 7, -3, 9, -8, 2][i],
  at: (i * 4.6) % 54,
  art: 3 + (i % 3),
  size: 7 + (i % 3) * 1.5,
}));
const LOOP = 54;

function drawSky(a: AimState) {
  if (skyBackdrop) ctx.drawImage(skyBackdrop, 0, 0, W, H);
  else {
    ctx.fillStyle = '#2b2550';
    ctx.fillRect(0, 0, W, H);
  }
  const scenery = (art: number, x: number, h: number, z: number, size: number, alpha: number) => {
    const im = skyScenery[art];
    if (!im) return;
    const p = aimProject(x, h, z),
      w = size * p.s;
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, p.x - w / 2, p.y - w / 2, w, w);
    ctx.globalAlpha = 1;
  };
  // (the castle and its ruins on the horizon gave way to the 달빛 회랑's castle at the bridge's end, 2026-12-12)
  // the cloud sea under the horizon, its clouds coming by
  const sea = ctx.createLinearGradient(0, AIM.camera.horizon - 10, 0, H);
  sea.addColorStop(0, 'rgba(150,140,220,0)');
  sea.addColorStop(0.18, 'rgba(150,140,220,.35)');
  sea.addColorStop(1, 'rgba(70,60,140,.75)');
  ctx.fillStyle = sea;
  ctx.fillRect(0, AIM.camera.horizon - 10, W, H);
  const clouds = CLOUDS.map(c => ({ ...c, z: 6 + ((((c.at - a.travel) % LOOP) + LOOP) % LOOP) })).sort(
    (p, q) => q.z - p.z,
  );
  for (const c of clouds)
    scenery(c.art, c.x, -1.2, c.z, c.size, 0.9 * clamp((60 - c.z) / 10, 0, 1) * clamp((c.z - 6) / 4, 0, 1));
  // the 달빛 회랑: the bridge over the cloud sea (render/aim-gallery.ts)
  drawGallery(a);
}

/** far away things fade in */
const fog = (z: number) => clamp((AIM.spawnZ + 8 - z) / 8, 0, 1);

function drawFoe(e: AimFoe) {
  const p = aimProject(e.x, e.h, e.z),
    size = (e.r / AIM.r) * AIM.look * p.s,
    frames = (e.flash > 0 ? batWhites : batFrames)[e.rank];
  let x = p.x;
  if (e.dive === 'windup' && !reduced) x += Math.sin(G.time * 70) * 0.12 * p.s;
  ctx.save();
  ctx.globalAlpha = fog(e.z);
  // the 정예's aura; a shooter's glow before it fires
  if (e.champion !== undefined) glow(x, p.y, size * 0.75, '255,154,213', 0.45);
  if (e.glow !== undefined) glow(x, p.y, size * 0.6, '255,110,70', 0.6 + 0.4 * Math.sin(G.time * 40));
  const im = frames?.[Math.floor(G.time * BAT_WING_FPS + e.i) % 4];
  if (im) ctx.drawImage(im, x - size / 2, p.y - size / 2, size, size);
  // a diver: a red ring while it shakes and dives
  if (e.dive === 'windup' || e.dive === 'go') {
    ctx.strokeStyle = '#ff4a3a';
    ctx.lineWidth = 3;
    ctx.globalAlpha *= 0.85;
    ctx.beginPath();
    ctx.arc(x, p.y, size * 0.45, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // its health, once it is hurt
  if (e.hp < e.maxHp && e.hp > 0) {
    const w = Math.max(24, size * 0.55),
      y = p.y + size * 0.36;
    ctx.fillStyle = '#061727aa';
    roundRect(x - w / 2, y, w, 4, 2);
    ctx.fill();
    ctx.fillStyle = e.champion !== undefined ? '#ff9ad5' : '#ffd36a';
    roundRect(x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 4, 2);
    ctx.fill();
  }
}
function glow(x: number, y: number, r: number, rgb: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawBoss(b: AimBoss) {
  if (b.dead) return;
  const p = aimProject(b.x, b.h, b.z),
    size = AIM.boss.look * p.s,
    pose = b.action === 'windup' ? 1 : b.action === 'charge' ? 2 : b.action === 'exposed' ? 3 : 0,
    im = (b.flash > 0 ? G.enemyWhites : G.enemyFrames)[MORNA_TYPE]?.[pose];
  let x = p.x;
  if (b.action === 'windup' && !reduced) x += Math.sin(G.time * 55) * 0.05 * p.s;
  ctx.save();
  ctx.globalAlpha = fog(b.z - 6);
  if (b.action === 'windup') glow(x, p.y, size * 0.7, '255,60,40', 0.35 + 0.25 * Math.sin(G.time * 18));
  if (b.action === 'exposed') glow(x, p.y, size * 0.65, '255,224,138', 0.4);
  if (im) ctx.drawImage(im, x - size / 2, p.y - size / 2, size, size);
  // its wind-up: how much of the break is dealt, as a ring closing
  if (b.action === 'windup') {
    const need = AIM.boss.breakShare * b.maxHp,
      r = size * 0.42;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(40,10,10,.6)';
    ctx.beginPath();
    ctx.arc(x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(x, p.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(b.taken / need, 0, 1));
    ctx.stroke();
  }
  ctx.restore();
}

function drawOrb(o: AimOrb) {
  const p = aimProject(o.x, o.h, Math.max(0.6, o.z)),
    r = o.r * p.s,
    g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2);
  g.addColorStop(0, '#fff1e0');
  g.addColorStop(0.35, o.color);
  g.addColorStop(1, 'rgba(255,60,40,0)');
  ctx.globalAlpha = fog(o.z);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawShot(s: AimShot) {
  const p = aimProject(s.x, s.h, s.z),
    q = aimProject(s.x + s.vx * 0.01, s.h + s.vh * 0.01, s.z + s.vz * 0.01),
    ang = Math.atan2(q.x - p.x, p.y - q.y);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);
  if (s.sword) {
    const l = clamp(0.5 * p.s, 8, 70);
    ctx.strokeStyle = HEROES[activeHeroId()].color;
    ctx.lineWidth = clamp(0.08 * p.s, 2, 8);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, l / 2);
    ctx.lineTo(0, -l / 2);
    ctx.stroke();
  } else if (slimeShot) {
    const { im, w, h } = heroShot(activeHeroId(), clamp(0.3 * p.s, 6, 90));
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
  }
  ctx.restore();
}

/** the line of fire, the aim point, and brackets on what it is locked on */
function drawAimPoint(a: AimState) {
  const m = muzzle(),
    from = aimProject(m.x, m.h, m.z),
    lock = a.lock && !a.lock.dead ? a.lock : undefined,
    at = lock ? aimProject(lock.x, lock.h, lock.z) : { x: a.rx, y: a.ry, s: 0 };
  ctx.save();
  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = 'rgba(255,240,200,.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(at.x, at.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 4;
  const r = 22;
  ctx.strokeStyle = lock ? '#ffffff' : 'rgba(255,255,255,.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(a.rx, a.ry, r, 0, Math.PI * 2);
  ctx.stroke();
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(a.rx + dx * (r - 8), a.ry + dy * (r - 8));
    ctx.lineTo(a.rx + dx * (r + 9), a.ry + dy * (r + 9));
    ctx.stroke();
  }
  if (lock) {
    const b = clamp(('r' in lock ? (lock as { r: number }).r : 0.5) * at.s + 10, 18, 120),
      k = 9;
    ctx.strokeStyle = '#7fffd4';
    ctx.lineWidth = 3;
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(at.x + sx * b, at.y + sy * (b - k));
      ctx.lineTo(at.x + sx * b, at.y + sy * b);
      ctx.lineTo(at.x + sx * (b - k), at.y + sy * b);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHero(a: AimState) {
  const hero = HEROES[activeHeroId()],
    frames = activeFrames(),
    im = frames[hero.hover && !reduced ? Math.floor(G.time * SLIME_HOVER_FPS) % 4 : 0];
  if (!im) return;
  const size = AIM.hero.size * (hero.art.frameScale ?? 1),
    shake = a.hurt > 0 && !reduced ? Math.sin(G.time * 90) * 6 * (a.hurt / 0.45) : 0,
    bob = reduced ? 0 : Math.sin(G.time * 2) * 3,
    cy = AIM.hero.top + AIM.hero.size / 2 + bob;
  ctx.save();
  ctx.shadowColor = 'rgba(10,0,40,.55)';
  ctx.shadowBlur = 18;
  ctx.drawImage(im, W / 2 - size / 2 + shake, cy - size / 2 + heroLift(size), size, size);
  ctx.restore();
  // the muzzle's flash
  if (a.muzzle > 0) {
    const m = muzzle(),
      p = aimProject(m.x, m.h, m.z);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glow(p.x, p.y + bob, 30, '160,240,255', 0.9 * (a.muzzle / 0.08));
    ctx.restore();
  }
}

/** the health gauge over the hero's head (2026-12-11 사용자: "체력 게이지는 영웅 머리위에") */
function drawGauge(a: AimState) {
  const w = 168,
    h = 14,
    x = W / 2 - w / 2,
    y = AIM.hero.top + 6,
    f = clamp(a.hp / a.maxHp, 0, 1),
    trail = clamp(a.trail / a.maxHp, 0, 1),
    shake = a.hurt > 0 && !reduced ? Math.sin(G.time * 80) * 3 * (a.hurt / 0.45) : 0;
  ctx.save();
  ctx.translate(shake, 0);
  ctx.fillStyle = 'rgba(15,10,35,.78)';
  ctx.strokeStyle = '#e6c98a';
  ctx.lineWidth = 2;
  roundRect(x, y, w, h, 7);
  ctx.fill();
  ctx.stroke();
  // what was just lost, falling behind
  if (trail > f) {
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    roundRect(x + 2, y + 2, (w - 4) * trail, h - 4, 5);
    ctx.fill();
  }
  const color = f > 0.5 ? '#7cf29a' : f > 0.25 ? '#ffd06a' : '#ff5a6a';
  ctx.fillStyle = color;
  if (f > 0) {
    roundRect(x + 2, y + 2, (w - 4) * f, h - 4, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.fillRect(x + 6, y + 3, Math.max(0, (w - 12) * f), 3);
  }
  ctx.font = '900 11px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,.7)';
  const text = `${fmt(Math.ceil(a.hp))} / ${fmt(a.maxHp)}`;
  ctx.strokeText(text, W / 2, y + h / 2 + 1);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, W / 2, y + h / 2 + 1);
  ctx.restore();
}

/** the wave under the score while the waves come (the stage box is hidden in this layout, styles/concept.css) */
function drawWaveChip(a: AimState) {
  if (G.state?.phase !== 'flight' || a.wave < 1) return;
  const text = `편대 ${a.wave} / ${AIM.waves}` + (a.foes.length ? ` · 남은 적 ${a.foes.length}` : ''),
    y = 92;
  ctx.save();
  ctx.font = '800 13px Arial, sans-serif';
  const w = ctx.measureText(text).width + 28;
  ctx.fillStyle = 'rgba(15,10,35,.7)';
  ctx.strokeStyle = 'rgba(230,201,138,.6)';
  ctx.lineWidth = 2;
  roundRect(W / 2 - w / 2, y - 12, w, 24, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe8b0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, y + 1);
  ctx.restore();
}

/** the effects as they are on the screen (aim.ts places them where the thing is drawn) */
function drawScreenFx() {
  for (const p of FX.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    ctx.fillRect(-p.r, -p.r / 2, p.r * 2.5, p.r);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (const r of FX.rings) {
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = r.life / r.total;
    ctx.lineWidth = (3 * r.life) / r.total;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r + (r.max - r.r) * (1 - r.life / r.total), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const l of FX.labels) {
    if ((l.delay ?? 0) > 0) continue;
    ctx.globalAlpha = Math.min(1, l.life * 3);
    const age = l.total - l.life,
      pop = reduced ? 1 : 1 + 0.65 * (1 - clamp(age / 0.1, 0, 1)) ** 3;
    ctx.save();
    ctx.translate(l.x, l.y);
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
  drawDamage(true);
}

/** 조준전's whole field (render/renderer.ts draws the overlays over it: the cut-in, the banner, the flash) */
export function drawAim() {
  const a = aim();
  drawSky(a);
  // everything in the air, far first
  const items: { z: number; draw: () => void }[] = [];
  for (const e of a.foes) if (!e.dead) items.push({ z: e.z, draw: () => drawFoe(e) });
  for (const o of a.orbs) if (!o.dead) items.push({ z: o.z, draw: () => drawOrb(o) });
  for (const s of a.shots) if (!s.dead) items.push({ z: s.z, draw: () => drawShot(s) });
  if (a.boss && !a.boss.dead) {
    const b = a.boss;
    items.push({ z: b.z, draw: () => drawBoss(b) });
  }
  items.sort((p, q) => q.z - p.z);
  for (const it of items) it.draw();
  if (G.mode === 'play' || G.mode === 'pause') drawAimPoint(a);
  drawHero(a);
  drawGauge(a);
  drawWaveChip(a);
  drawScreenFx();
  // hurt: the edges go red
  if (a.hurt > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.7);
    g.addColorStop(0, 'rgba(255,40,40,0)');
    g.addColorStop(1, `rgba(255,40,40,${0.5 * (a.hurt / 0.45)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}
