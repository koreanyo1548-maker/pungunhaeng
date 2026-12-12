// 큰 순간의 연출 (2026-12-09 연출 점검, docs/fx-guidelines.md 4장): 피격, 필살기 컷인, 보스 등장, 보스 격파.
// 원칙: 첫 프레임이 가장 세다(섬광·가장 큰 크기·흰 실루엣이 먼저, 그다음 줄어든다). 큰 순간은 일러스트가 말한다.
// 글자는 이름 한 단어만. 그림만 그린다: 게임 상태와 게임 RNG를 건드리지 않는다(흔들림 G.shake는 그리기만 쓴다).
import { MORNA_POSE, MORNA_TYPE } from '../data/stages';
import { G } from '../core/context';
import { runHero } from '../core/run';
import { H, W, ctx, reduced } from '../core/dom';
import { clamp } from '../core/math';
import { heroCutins, heroPictures } from '../core/assets';
import { FX } from './fx-state';
import { atHero } from './perspective';

/** 0 → 1 with a hard start (most of the way in the first frames) */
const easeOut = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3;
/** a scale that starts at `from` on the first frame and settles to 1 in `dur` seconds */
const punch = (age: number, dur: number, from: number) => 1 + (from - 1) * (1 - clamp(age / dur, 0, 1)) ** 3;
/** a flash at full strength on its first frame, gone after `dur` seconds */
const flashOf = (age: number, peak: number, dur: number) => peak * Math.max(0, 1 - age / dur) ** 2;
const shake = (n: number) => {
  if (!reduced) G.shake = Math.max(G.shake, n);
};

// ---- state (render only; reset with a run)
interface Hurt {
  age: number;
  /** the hit that ended the run: longer, and the field goes dark */
  fatal: boolean;
}
interface Cutin {
  age: number;
  total: number;
  hero: string;
  name: string;
  heroName: string;
  color: string;
}
interface Clear {
  age: number;
  total: number;
  boss: string;
  stage: number;
  next: string;
  color: string;
  stamped: boolean;
}
let hurt: Hurt | null = null,
  cutin: Cutin | null = null,
  clear: Clear | null = null;
const portraits = new Map<string, HTMLImageElement>();

function portrait(hero: string) {
  let im = portraits.get(hero);
  // (its own cut-in picture when it has one; none does now, so its illustration)
  const src = heroCutins[hero] ?? heroPictures[hero];
  if (!im && src) {
    im = new Image();
    im.src = src;
    portraits.set(hero, im);
  }
  return im?.complete && im.naturalWidth ? im : null;
}

export function resetSpectacle() {
  hurt = cutin = clear = null;
}
/** the hero was hit */
export function hurtSpectacle() {
  hurt = { age: 0, fatal: runHero().hp <= 0 };
  shake(hurt.fatal ? 20 : 13);
}
/** a 필살기: the hero's illustration cuts across the screen with the 필살기's name */
export function cutinSpectacle(c: { hero: string; name: string; heroName: string; color: string }) {
  cutin = { ...c, age: 0, total: reduced ? 0.6 : 0.95 };
  portrait(c.hero);
  shake(9);
}
/** the boss fell: a white-out, light from where it fell, then one word */
export function clearSpectacle(c: { boss: string; stage: number; next: string; color: string; total: number }) {
  clear = { ...c, age: 0, stamped: false };
  shake(18);
}
/** the boss's name card (FX.bossIntro is set by the rules' port): it lands with a shake */
export function bossIntroStarted() {
  shake(16);
}

export function updateSpectacle(dt: number) {
  if (hurt && (hurt.age += dt) > (hurt.fatal ? 1.2 : 0.6)) hurt = null;
  if (cutin && (cutin.age += dt) > cutin.total) cutin = null;
  if (clear) {
    clear.age += dt;
    if (!clear.stamped && clear.age >= STAMP_AT) {
      clear.stamped = true;
      shake(12);
    }
    if (clear.age > clear.total) clear = null;
  }
}

// ---- 피격: the edges of the screen flash red at once, the hero bursts white, cracks fly out
function drawHurt() {
  if (!hurt) return;
  const a = hurt.age,
    k = hurt.fatal ? 1 : Math.max(0, 1 - a / 0.6);
  ctx.save();
  // the fatal hit: the field sinks into the dark while the result comes up (styles/spectacle.css)
  if (hurt.fatal) {
    ctx.fillStyle = `rgba(8,2,6,${Math.min(0.7, a * 1.4)})`;
    ctx.fillRect(0, 0, W, H);
  }
  // the first frame: the whole screen goes red-white
  const first = flashOf(a, reduced ? 0.12 : 0.38, 0.1);
  if (first > 0) {
    ctx.fillStyle = `rgba(255,70,60,${first})`;
    ctx.fillRect(0, 0, W, H);
  }
  // the edges stay red a little longer
  const g = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.22, W / 2, H * 0.55, H * 0.72);
  g.addColorStop(0, 'rgba(255,30,40,0)');
  g.addColorStop(1, `rgba(220,10,30,${0.8 * k * k})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  if (reduced || a > (hurt.fatal ? 0.5 : 0.3)) return;
  // at the hero: a white burst and eight cracks
  atHero(() => {
    const x = runHero().x,
      y = runHero().y - 20,
      t = a / (hurt!.fatal ? 0.5 : 0.3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const r = 30 + 90 * easeOut(t * 1.6),
      glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, `rgba(255,255,255,${0.95 * (1 - t)})`);
    glow.addColorStop(0.45, `rgba(255,120,110,${0.6 * (1 - t)})`);
    glow.addColorStop(1, 'rgba(255,60,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,235,225,${1 - t})`;
    ctx.lineCap = 'round';
    ctx.lineWidth = 4 * (1 - t) + 1;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.3,
        r0 = 24 + 70 * easeOut(t * 1.4),
        r1 = r0 + 34 * (1 - t);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0);
      ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1);
      ctx.stroke();
    }
    ctx.restore();
  });
}

// ---- 필살기 컷인: a slanted band slams across, the hero's illustration rushes in, the name lands
const BAND_Y = 250,
  BAND_H = 150,
  SLANT = 46;
function bandPath(top: number, bottom: number) {
  ctx.beginPath();
  ctx.moveTo(0, top + SLANT);
  ctx.lineTo(W, top);
  ctx.lineTo(W, bottom);
  ctx.lineTo(0, bottom + SLANT);
  ctx.closePath();
}
function drawCutin() {
  if (!cutin) return;
  const c = cutin,
    a = c.age,
    out = clamp((a - (c.total - 0.16)) / 0.16, 0, 1),
    fade = 1 - out;
  ctx.save();
  // the first frame: a flash in the 필살기's colour
  const first = flashOf(a, reduced ? 0.15 : 0.55, 0.12);
  if (first > 0) {
    ctx.fillStyle = '#fffbe8';
    ctx.globalAlpha = first;
    ctx.fillRect(0, 0, W, H);
  }
  // the band: full height on its first frame (no growing in), then it thins out as it leaves
  const half = (BAND_H / 2) * punch(a, 0.1, 1.5) * (1 - out * 0.85),
    top = BAND_Y - half,
    bottom = BAND_Y + half;
  ctx.globalAlpha = 0.9 * fade;
  const g = ctx.createLinearGradient(0, top, 0, bottom + SLANT);
  g.addColorStop(0, '#0b0f1ef0');
  g.addColorStop(0.5, '#141a33f0');
  g.addColorStop(1, '#0b0f1ef0');
  ctx.fillStyle = g;
  bandPath(top, bottom);
  ctx.fill();
  // speed lines racing through the band
  ctx.save();
  bandPath(top, bottom);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = c.color;
  for (let i = 0; i < 14; i++) {
    const y = top + ((i * 37) % (bottom - top + SLANT)),
      len = 80 + ((i * 53) % 120),
      x = W - ((a * 2400 + i * 97) % (W + len * 2));
    ctx.globalAlpha = 0.35 * fade;
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y - len * (SLANT / W));
    ctx.stroke();
  }
  ctx.restore();
  // the hero, rushing in from the right; the head may rise out of the band
  const im = portrait(c.hero);
  if (im) {
    const h = 330,
      w = (im.naturalWidth / im.naturalHeight) * h,
      x = W * 0.56 + (1 - easeOut(a / 0.13)) * 260 - a * 26 - out * 160,
      y = top - 96;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, top - 120);
    ctx.lineTo(W, top - 120);
    ctx.lineTo(W, bottom);
    ctx.lineTo(0, bottom + SLANT);
    ctx.closePath();
    ctx.clip();
    ctx.globalAlpha = fade;
    ctx.drawImage(im, x, y, w, h);
    // its first frames are white, then the colours come in
    const white = flashOf(a, 0.9, 0.12);
    if (white > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = white;
      ctx.drawImage(im, x, y, w, h);
    }
    ctx.restore();
  }
  // the band's edges
  ctx.globalAlpha = fade;
  ctx.strokeStyle = c.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, top + SLANT);
  ctx.lineTo(W, top);
  ctx.moveTo(0, bottom + SLANT);
  ctx.lineTo(W, bottom);
  ctx.stroke();
  // the name lands, large, a beat after the band
  const na = a - 0.04;
  if (na > 0) {
    const s = punch(na, 0.12, 1.9);
    ctx.save();
    ctx.translate(30, BAND_Y + 30);
    ctx.rotate(-Math.atan2(SLANT, W));
    ctx.scale(s, s);
    ctx.globalAlpha = fade * Math.min(1, na / 0.03);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = "800 15px 'Noto Sans KR', Arial";
    ctx.fillStyle = c.color;
    ctx.fillText(c.heroName, 2, -46);
    ctx.font = "900 50px 'Noto Sans KR', Arial";
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#05060c';
    ctx.strokeText(c.name, 0, 0);
    const tg = ctx.createLinearGradient(0, -44, 0, 4);
    tg.addColorStop(0, '#ffffff');
    tg.addColorStop(1, c.color);
    ctx.fillStyle = tg;
    ctx.fillText(c.name, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

// ---- 보스 등장: the screen darkens, bars slam in, the boss lands huge in white, then its name
function rays(x: number, y: number, color: string, alpha: number, spin: number, n = 14, len = 700) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.rotate(spin);
  const g = ctx.createRadialGradient(0, 0, 20, 0, 0, len);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2,
      w = 0.07 + (i % 3) * 0.04;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, len, a0 - w, a0 + w);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
export function drawBossIntro() {
  const b = FX.bossIntro;
  if (!b) return;
  const a = b.total - b.life,
    fade = Math.min(1, b.life / 0.3),
    cy = 330;
  ctx.save();
  // the field goes dark at once
  ctx.globalAlpha = 0.62 * fade;
  ctx.fillStyle = '#04060b';
  ctx.fillRect(0, 0, W, H);
  // light behind the boss, turning slowly
  ctx.globalAlpha = 1;
  if (!reduced) rays(240, cy, b.color, 0.42 * fade * (0.6 + 0.4 * punch(a, 0.25, 2)), a * 0.35);
  // the boss lands: largest and white on the first frame
  const pose = b.type === MORNA_TYPE ? MORNA_POSE.idle : 2,
    im = G.enemyFrames[b.type]?.[pose] || G.enemyFrames[b.type]?.[0],
    white = G.enemyWhites[b.type]?.[pose] || G.enemyWhites[b.type]?.[0],
    size = 440 * punch(a, 0.16, 1.35) * (1 + a * 0.03);
  if (im) {
    ctx.globalAlpha = fade;
    ctx.drawImage(im, 240 - size / 2, cy - size / 2, size, size);
    const wa = flashOf(a, 1, 0.16);
    if (wa > 0 && white) {
      ctx.globalAlpha = wa * fade;
      ctx.drawImage(white, 240 - size / 2, cy - size / 2, size, size);
    }
  }
  // cinema bars slam in from the edges
  const bar = 92 * easeOut(a / 0.1) * fade;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, bar);
  ctx.fillRect(0, H - bar, W, bar);
  ctx.fillStyle = b.color;
  ctx.globalAlpha = 0.9 * fade;
  ctx.fillRect(0, bar - 2, W, 2);
  ctx.fillRect(0, H - bar, W, 2);
  // the name, a beat later
  const na = a - 0.22;
  if (na > 0) {
    const s = punch(na, 0.12, 1.8);
    ctx.save();
    ctx.translate(240, 600);
    ctx.scale(s, s);
    ctx.globalAlpha = fade * Math.min(1, na / 0.04);
    ctx.textAlign = 'center';
    ctx.font = "800 14px 'Noto Sans KR', Arial";
    ctx.fillStyle = b.color;
    ctx.fillText('보 스', 0, -50);
    ctx.font = "900 52px 'Noto Serif KR', 'Batang', serif";
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#05060c';
    ctx.strokeText(b.name, 0, 0);
    const tg = ctx.createLinearGradient(0, -46, 0, 6);
    tg.addColorStop(0, '#fffaf0');
    tg.addColorStop(1, b.color);
    ctx.fillStyle = tg;
    ctx.fillText(b.name, 0, 0);
    ctx.restore();
  }
  // the first frame's flash
  const first = flashOf(a, reduced ? 0.15 : 0.7, 0.12);
  if (first > 0) {
    ctx.globalAlpha = first;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

// ---- 보스 격파: a white-out at once, light from the boss, then "격파" stamped (after the blast has been seen)
const STAMP_AT = 0.5;
function drawClear() {
  if (!clear) return;
  const c = clear,
    a = c.age,
    fade = Math.min(1, (c.total - a) / 0.35);
  ctx.save();
  // light from the middle of the field, fading over a second and a half
  if (!reduced) rays(240, 330, c.color, 0.55 * Math.max(0, 1 - a / 1.6) * fade, a * 0.5, 18, 760);
  const sa = a - STAMP_AT;
  if (sa > 0) {
    // the field dims under the word
    ctx.globalAlpha = Math.min(0.45, sa * 3) * fade;
    ctx.fillStyle = '#05060b';
    ctx.fillRect(0, 0, W, H);
    // a ring bursts from the word as it lands
    if (sa < 0.5) {
      ctx.globalAlpha = (1 - sa / 0.5) * fade;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 6 * (1 - sa / 0.5) + 1;
      ctx.beginPath();
      ctx.arc(240, 380, 60 + 260 * easeOut(sa / 0.5), 0, Math.PI * 2);
      ctx.stroke();
    }
    const s = punch(sa, 0.13, 2.3);
    ctx.save();
    ctx.translate(240, 400);
    ctx.rotate(-0.06);
    ctx.scale(s, s);
    ctx.globalAlpha = fade * Math.min(1, sa / 0.03);
    ctx.textAlign = 'center';
    ctx.font = "900 96px 'Noto Serif KR', 'Batang', serif";
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#140a02';
    ctx.strokeText('격파', 0, 0);
    const tg = ctx.createLinearGradient(0, -84, 0, 10);
    tg.addColorStop(0, '#fffef6');
    tg.addColorStop(0.55, '#ffe08a');
    tg.addColorStop(1, '#ff9d3b');
    ctx.fillStyle = tg;
    ctx.fillText('격파', 0, 0);
    // its first frames are white
    const wa = flashOf(sa, 1, 0.12);
    if (wa > 0) {
      ctx.globalAlpha = wa * fade;
      ctx.fillStyle = '#fff';
      ctx.fillText('격파', 0, 0);
    }
    ctx.restore();
    // the boss's name, then the stage opened
    const la = sa - 0.18;
    if (la > 0) {
      ctx.globalAlpha = fade * Math.min(1, la / 0.15);
      ctx.textAlign = 'center';
      ctx.font = "800 17px 'Noto Sans KR', Arial";
      ctx.fillStyle = '#f6ecd6';
      ctx.fillText(`S${c.stage} · ${c.boss}`, 240, 446 + (1 - easeOut(la / 0.2)) * 10);
    }
    const na = sa - 0.45;
    if (c.next && na > 0) {
      const s2 = punch(na, 0.1, 1.4);
      ctx.save();
      ctx.translate(240, 490);
      ctx.scale(s2, s2);
      ctx.globalAlpha = fade * Math.min(1, na / 0.05);
      ctx.font = "800 15px 'Noto Sans KR', Arial";
      const w = ctx.measureText(c.next).width + 36;
      ctx.fillStyle = '#0b1320e6';
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -17, w, 30, 15);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.color;
      ctx.textAlign = 'center';
      ctx.fillText(c.next, 0, 4);
      ctx.restore();
    }
  }
  // the white-out on the first frame
  const first = flashOf(a, reduced ? 0.2 : 0.92, 0.18);
  if (first > 0) {
    ctx.globalAlpha = first;
    ctx.fillStyle = '#fffdf2';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

/** drawn over the field (render/renderer.ts): the 피격 edge first, the big moments on top */
export function drawSpectacle() {
  drawHurt();
  drawCutin();
  drawClear();
}
