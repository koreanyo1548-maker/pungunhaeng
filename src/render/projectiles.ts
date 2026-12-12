import { MORNA_TYPE } from '../data/stages';
import type { Shot } from '../core/state-types';
import { HEROES } from '../data/heroes';
import type { HeroId } from '../data/roster';
import type { Hazard, HazardKind, Spear } from '../core/state-types';
import { BASIC_SHOT_ART, drawSkillShot, heroShotFrame } from '../render/skill-animation';
import { G } from '../core/context';
import { atShot } from './perspective';
import { projectileArt, propArt, combatProjectileArt, heroShots } from '../core/assets';
import { ctx, reduced } from '../core/dom';
import { region } from '../systems/stage-info';
import { drawGlow } from './glows';
import { pickupArt } from '../core/pickup-art';
import type { PickupKind } from '../entities/pickups';
import { slimeShot, SLIME_SHOT_SIZE } from '../core/slime-battle-art';
import { activeHeroId } from '../systems/formation';

/** A hover hero's basic shot as drawn: its own picture (HeroArt.shot, e.g. 골디나's 동전) or 루미나's 마력탄, with
 *  the width and height at a size of `size` (the 마력탄 is square). Drawing only; the hit is the same for all. */
export function heroShot(id: string = activeHeroId(), size = SLIME_SHOT_SIZE) {
  const own = heroShots[id];
  if (!own) return { im: slimeShot as CanvasImageSource, w: size, h: size };
  const w = size * (HEROES[id as HeroId].art.shotScale ?? 1);
  return { im: own as CanvasImageSource, w, h: (w * own.height) / own.width };
}

const shotPictures = new Map<string, string>();
/** A picture of a hero's basic shot (the 영웅 popup): their own frame, or the shared basic shot; cached */
export function shotPicture(id: string): string {
  let url = shotPictures.get(id);
  if (!url) {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    if (HEROES[id as HeroId]?.hover) {
      // the whole shot fits the square (a tall one, like 골디나's 동전, is narrower)
      const { im, w, h } = heroShot(id, 96),
        k = 96 / Math.max(w, h);
      g.drawImage(im, (96 - w * k) / 2, (96 - h * k) / 2, w * k, h * k);
    } else g.drawImage(heroShotFrame(id) ?? projectileArt[0], 0, 0, 96, 96);
    url = c.toDataURL();
    shotPictures.set(id, url);
  }
  return url;
}
export function blade(x: number, y: number, angle: number, length: number, color: string) {
  drawVfxSprite(projectileArt[6], x, y, length, length, angle);
}
export function drawHeroShots() {
  // (원근 시점 테스트: each shot at its projected place, as large as the hero is drawn and turned the way it moves on
  // screen, render/perspective.ts)
  for (const s of G.shots) atShot(s, () => drawShot(s));
}
function drawShot(s: Shot) {
  {
    if (s.basic && s.art === 'slime') {
      const { im, w, h } = heroShot();
      drawVfxSprite(im, s.x, s.y, w, h, Math.atan2(s.vx, s.vy ?? 900));
      return;
    }
    if (drawSkillShot(s)) return;
    // Positive vx rotates upward-facing art clockwise.
    const rot = Math.atan2(s.vx, s.vy ?? 900),
      idx = ({ qi: 0, sword: 1, knife: 2, gang: 3, orb: 4 } as Record<string, number>)[s.kind] ?? 1;
    const size =
      (s.basic ? BASIC_SHOT_ART : 1) *
      (s.kind === 'gang'
        ? Math.max(70, (s.w || 8) * 5)
        : s.kind === 'sword'
          ? 48
          : s.kind === 'knife'
            ? 34
            : s.kind === 'orb'
              ? 32
              : 36);
    const im =
      s.art === 'mancheon' ? combatProjectileArt[5] : s.art === 'dobeop' ? projectileArt[3] : projectileArt[idx];
    if (s.art === 'mancheon' && !reduced)
      drawVfxSprite(im, s.x - s.vx * 0.024, s.y + (s.vy ?? 900) * 0.024, 28, 42, rot, 0.25);
    if (s.kind === 'orb' && !reduced)
      drawVfxSprite(
        projectileArt[idx],
        s.x - s.vx * 0.018,
        s.y + (s.vy ?? 900) * 0.018,
        size * 0.75,
        size * 0.75,
        rot,
        0.22,
      );
    drawVfxSprite(im, s.x, s.y, s.art === 'mancheon' ? 36 : size, s.art === 'mancheon' ? 48 : size, rot);
  }
}
/** 죽창 and 운석 are drawn larger than their hit (render only; the hit radius stays `r`) */
const SPEAR_ART = 1.25,
  METEOR_ART = 1.25;
/** How each kind of hazard is drawn at (h.x, h.y), turned along its flight (`angle`; `heading` points forward). The
 *  hit stays its r (systems/plane.ts). One entry per kind (data/hazard-kinds.ts has its rules). */
const HAZARD_ART: Record<HazardKind, (h: Hazard, r: number, angle: number, heading: number) => void> = {
  spear: (h: Spear, r, angle, heading) => {
    if (h.skin === 'wind') drawVfxSprite(projectileArt[7], h.x, h.y, r * 3.5, r * 5, angle + Math.PI);
    else {
      // drawn 1.25x (the hit stays r); a jade laser trail behind it, its head just inside the tip (render/glows.ts)
      const length = r * 6 * SPEAR_ART;
      drawGlow(
        'spear',
        h.x + Math.cos(heading) * (length / 2 - 11),
        h.y + Math.sin(heading) * (length / 2 - 11),
        1.86,
        heading,
        h.x * 0.013,
      );
      drawVfxSprite(propArt[2], h.x, h.y, r * 2.2 * SPEAR_ART, length, angle);
    }
  },
  orb: (h, r) => {
    // a boss orb (원근, entities/boss.ts): a dark sphere with a glowing rim, always facing the camera
    const g = ctx.createRadialGradient(h.x - r * 0.25, h.y - r * 0.3, r * 0.1, h.x, h.y, r);
    g.addColorStop(0, '#5a2a6e');
    g.addColorStop(0.7, '#2a0f38');
    g.addColorStop(1, '#14061c');
    ctx.shadowBlur = 0;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(h.x, h.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ff5fa8';
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.arc(h.x, h.y, r * 0.95, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha *= 0.35;
    ctx.lineWidth = r * 0.45;
    ctx.beginPath();
    ctx.arc(h.x, h.y, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
  },
  meteor: (h, r, angle, heading) => {
    // drawn 1.25x (the hit stays r) with a fire tail behind it
    drawGlow('meteor', h.x, h.y, 1.57, heading, h.x * 0.017);
    drawVfxSprite(combatProjectileArt[4], h.x, h.y, r * 2.7 * METEOR_ART, r * 2.7 * METEOR_ART, angle);
  },
  // the boss's 낙석: a 운석's picture (its own stone art can come later, docs/codex-art-handoff.md)
  boulder: (h, r, angle, heading) => {
    drawGlow('meteor', h.x, h.y, 1.57, heading, h.x * 0.017);
    drawVfxSprite(combatProjectileArt[4], h.x, h.y, r * 2.7 * METEOR_ART, r * 2.7 * METEOR_ART, angle);
  },
  bullet: (h, r, angle) => {
    // a boss bullet (탑뷰). (2026-12-04: a `foe` branch that nothing ever set was removed)
    const index = { 6: 1, 7: 2, 8: 3, [MORNA_TYPE]: 0 }[region().type] ?? 2;
    drawVfxSprite(combatProjectileArt[index], h.x, h.y, r * 2.8, r * 2.8, angle + Math.PI);
  },
};
export function drawFieldHazard(h: Hazard) {
  if (h.dead) return;
  const r = Math.max(5, h.r);
  const angle = Math.atan2(h.vy || 1, h.vx || 0) - Math.PI / 2;
  // Art follows velocity; collision remains centered at h.x/h.y with the original h.r.
  ctx.save();
  ctx.shadowColor = '#ff503b';
  ctx.shadowBlur = 3;
  HAZARD_ART[h.kind](h, r, angle, angle + Math.PI / 2);
  ctx.restore();
}

const PICKUP_DRAW_SIZE = { coin: 30, magnet: 56, double: 56, dual: 56, hyper: 58 } satisfies Record<PickupKind, number>;
export function drawPickup(p: {
  kind: PickupKind;
  x: number;
  y: number;
  life: number;
  phase: number;
  vx?: number;
  vy: number;
}) {
  const size = PICKUP_DRAW_SIZE[p.kind];
  if (!size) return;
  const grow = Math.min(1, 0.55 + (10 - p.life) * 3),
    lean = Math.max(-0.5, Math.min(0.5, (p.vx || 0) / 340));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(grow, grow);
  if (p.kind === 'coin') {
    // Spins fast while rising, slower as it falls.
    ctx.rotate(lean);
    ctx.scale(Math.max(0.2, Math.abs(Math.cos(G.time * (p.vy < 0 ? 16 : 8) + p.phase))), 1);
  } else {
    ctx.rotate(lean + Math.sin(G.time * 3 + p.phase) * 0.08);
  }
  drawVfxSprite(pickupArt[p.kind], 0, 0, size);
  ctx.restore();
}
export function drawVfxSprite(im: CanvasImageSource, x: number, y: number, w: number, h = w, angle = 0, alpha = 1) {
  if (!im) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha *= alpha;
  ctx.drawImage(im, -w / 2, -h / 2, w, h);
  ctx.restore();
}
