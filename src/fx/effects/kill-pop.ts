// 처치 "펑" (2026-12-07, 사용자: "펑 터지는 연출이면 좋겠거든"). One burst at the kill, at full size from its first
// frame (docs/direction-principles.md: impact on the first frame, a few big shapes, no dust), gone in about 0.3 s,
// leaving the 골드. Every look is a mix of the layers below, tuned by numbers (presets/kill-pop.json):
//   flash  a white disc, full size at once, fading fast
//   ball   a fireball in the enemy's colour warmed toward orange, swelling a little
//   ring   a shock ring pushed outward
//   chunks a few thick shards thrown out (ink drops with `ink`)
//   smoke  a few soft puffs drifting apart
//   ink    an ink blot instead of the fireball (a 무협 brush look), and `seal` a small red seal
import { mulberry32 } from '../../core/rng';
import type { FxDef, FxParams } from '../types';

const ease = (k: number) => 1 - (1 - k) ** 3;
const fadeOut = (k: number, from: number) => (k < from ? 1 : Math.max(0, 1 - (k - from) / (1 - from)));
function hex(c: string): [number, number, number] {
  const h = c.replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}
function mix(a: string, b: string, k: number) {
  const [x, y] = [hex(a), hex(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
}
function rgba(c: string, a: number) {
  const m = /rgb\((\d+),(\d+),(\d+)\)/.exec(c);
  const [r, g, b] = m ? [m[1], m[2], m[3]] : hex(c);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
}

export const KILL_POP: FxDef = {
  id: 'kill-pop',
  title: '처치 펑',
  moment: 'kill',
  seeded: true,
  start(at, p: FxParams) {
    const rnd = mulberry32(at.seed),
      R = (at.size / 2) * p.size,
      warm = mix(at.color, '#ff9a3c', p.warm),
      dark = mix(at.color, '#1a1020', 0.55),
      chunks = Array.from({ length: Math.round(p.chunks) }, (_, i) => ({
        a: (i / Math.max(1, p.chunks)) * Math.PI * 2 + (rnd() - 0.5) * 0.8,
        v: p.chunkSpeed * (0.7 + rnd() * 0.5),
        s: R * (0.16 + rnd() * 0.12),
        spin: (rnd() - 0.5) * 12,
      })),
      puffs = Array.from({ length: p.smoke > 0 ? 3 : 0 }, () => ({
        a: rnd() * Math.PI * 2,
        d: R * (0.2 + rnd() * 0.3),
      })),
      blot = Array.from({ length: 14 }, () => 0.85 + rnd() * 0.35),
      drops = Array.from({ length: p.ink > 0 ? 6 : 0 }, () => ({
        a: rnd() * Math.PI * 2,
        d: 1.2 + rnd() * 0.7,
        r: 0.08 + rnd() * 0.1,
      })),
      sealTurn = (rnd() - 0.5) * 0.5,
      lobeTurn = rnd() * Math.PI * 2,
      lobeR = Array.from({ length: 10 }, () => 0.36 + rnd() * 0.14),
      dur = Math.max(
        p.flashMs,
        p.ballMs,
        p.ringMs,
        p.chunkMs,
        p.smoke > 0 ? p.smokeMs : 0,
        p.seal > 0 ? p.ballMs * 1.6 : 0,
      );
    let t = 0;
    return {
      x: at.x,
      y: at.y,
      update(dt) {
        t += dt * 1000;
        return t < dur;
      },
      draw(c) {
        c.save();
        // smoke first (under the burst)
        if (p.smoke > 0 && t < p.smokeMs) {
          const k = t / p.smokeMs;
          for (const f of puffs) {
            const d = f.d + R * 0.6 * ease(k);
            c.fillStyle = rgba('#3b3346', p.smoke * 0.45 * (1 - k));
            c.beginPath();
            c.arc(Math.cos(f.a) * d, Math.sin(f.a) * d, R * (0.45 + 0.55 * ease(k)), 0, Math.PI * 2);
            c.fill();
          }
        }
        // ink blot (instead of the fireball)
        if (p.ink > 0 && t < p.ballMs) {
          const k = t / p.ballMs,
            r = R * (0.95 + 0.2 * ease(k));
          c.fillStyle = rgba('#140d16', p.ink * fadeOut(k, 0.45));
          c.beginPath();
          blot.forEach((m, i) => {
            const a = (i / blot.length) * Math.PI * 2,
              x = Math.cos(a) * r * m,
              y = Math.sin(a) * r * m;
            if (i) c.lineTo(x, y);
            else c.moveTo(x, y);
          });
          c.closePath();
          c.fill();
          for (const d of drops) {
            c.beginPath();
            c.arc(
              Math.cos(d.a) * R * d.d * (0.8 + 0.4 * ease(k)),
              Math.sin(d.a) * R * d.d * (0.8 + 0.4 * ease(k)),
              R * d.r,
              0,
              Math.PI * 2,
            );
            c.fill();
          }
        }
        // fireball: a cartoon cloud of solid lobes (`lobes`) with a bright core, or a soft glow without lobes
        if (p.ball > 0 && t < p.ballMs) {
          const k = t / p.ballMs,
            grow = 0.9 + 0.3 * ease(k),
            a = p.ball * fadeOut(k, 0.45);
          if (p.lobes >= 1) {
            const n = Math.round(p.lobes),
              cloud = (scale: number, color: string) => {
                c.fillStyle = color;
                c.beginPath();
                c.arc(0, 0, R * 0.62 * scale * grow, 0, Math.PI * 2);
                for (let i = 0; i < n; i++) {
                  const ang = lobeTurn + (i / n) * Math.PI * 2,
                    d = R * 0.5 * scale * grow;
                  c.moveTo(Math.cos(ang) * d + R * lobeR[i] * scale * grow, Math.sin(ang) * d);
                  c.arc(Math.cos(ang) * d, Math.sin(ang) * d, R * lobeR[i] * scale * grow, 0, Math.PI * 2);
                }
                c.fill();
              };
            // the outer cloud in the warmed colour, the core lighter, shrinking as it burns out
            cloud(1, rgba(warm, a));
            cloud(0.62 * (1 - 0.5 * k), rgba('#fff1c4', a));
          } else {
            const r = R * (0.85 + 0.35 * ease(k)),
              g = c.createRadialGradient(0, 0, 0, 0, 0, r);
            g.addColorStop(0, rgba('#fff6dc', a));
            g.addColorStop(0.45, rgba(warm, a));
            g.addColorStop(1, rgba(warm, 0));
            c.fillStyle = g;
            c.beginPath();
            c.arc(0, 0, r, 0, Math.PI * 2);
            c.fill();
          }
        }
        // shock ring
        if (p.ring > 0 && t < p.ringMs) {
          const k = t / p.ringMs;
          c.strokeStyle = rgba(p.ink > 0 ? '#2a1a24' : '#ffe2a8', p.ring * (1 - k));
          c.lineWidth = Math.max(0.5, R * 0.16 * (1 - k));
          c.beginPath();
          c.arc(0, 0, R * (1 + (p.ringScale - 1) * ease(k)), 0, Math.PI * 2);
          c.stroke();
        }
        // shards
        if (t < p.chunkMs) {
          const k = t / p.chunkMs,
            s = t / 1000;
          for (const h of chunks) {
            const d = R * 0.4 + h.v * s,
              x = Math.cos(h.a) * d,
              y = Math.sin(h.a) * d + 260 * s * s;
            c.save();
            c.translate(x, y);
            c.rotate(h.a + h.spin * s);
            c.globalAlpha = 1 - k;
            c.fillStyle = p.ink > 0 ? '#140d16' : dark;
            c.beginPath();
            if (p.ink > 0) c.arc(0, 0, h.s * 0.6, 0, Math.PI * 2);
            else {
              c.moveTo(-h.s, -h.s * 0.45);
              c.lineTo(h.s, -h.s * 0.2);
              c.lineTo(h.s * 0.6, h.s * 0.5);
              c.lineTo(-h.s * 0.8, h.s * 0.35);
              c.closePath();
            }
            c.fill();
            c.restore();
          }
        }
        // the flash: full size on the first frame
        if (p.flash > 0 && t < p.flashMs) {
          const k = t / p.flashMs;
          c.fillStyle = rgba('#fff4d6', p.flash * (1 - k) ** 0.5);
          c.beginPath();
          c.arc(0, 0, R * (0.95 - 0.1 * k), 0, Math.PI * 2);
          c.fill();
        }
        // a small red seal over the ink
        if (p.seal > 0 && t > 40 && t < p.ballMs * 1.6) {
          const k = (t - 40) / (p.ballMs * 1.6 - 40),
            s = R * 0.34;
          c.rotate(sealTurn);
          c.fillStyle = rgba('#c8322b', p.seal * fadeOut(k, 0.6));
          c.fillRect(-s / 2, -s / 2, s, s);
        }
        c.restore();
      },
    };
  },
};
