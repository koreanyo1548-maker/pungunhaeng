import { runHero } from '../../core/run';
import { present } from '../../core/presentation';
import type { Boss } from '../../core/state-types';
import { G } from '../../core/context';
import { W } from '../../core/dom';
import { clamp } from '../../core/math';
import { region } from '../../systems/stage-info';
import type { BossPatternDef } from './types';
import { bulletSpeed, bulletY, flightTime, orb, orbSpeed, rowAround, throwY, throwsOrbs } from './shared';

/** how far apart a fan's orbs arrive (px): at full health, and below 45% */
const FAN_STEP = { full: 160, low: 128 },
  /** seconds the second fan comes behind the first */
  FAN_AFTER = 0.6;

/** a fan from the boss whose orbs arrive every `step` px outward from a gap at `gap` (sideways speeds set so each
 *  arrives where meant) */
function throwFan(e: Boss, gap: number, step: number) {
  const speed = orbSpeed(),
    time = flightTime(e, speed);
  for (const x of rowAround(gap, step)) orb(e.x, throwY(e), (x - e.x) / time, speed);
}
/** 원근, by turns: two fans, then a burst of three at where the hero is now */
function orbVolley(e: Boss) {
  if (e.volley % 2 === 0) {
    // two fans from the boss, the second FAN_AFTER s behind with its orbs half a step over (2026-12-03 사용자: wide
    // enough to read as dodgeable, "피할 수 없을 것처럼 보이는 간격", and two to keep the threat). The first's gap is
    // 150 px to one side of where the hero was (the side turns each time); the second's moves half a step toward the
    // middle. Its orbs arrive FAN_STEP apart, denser below 45% health.
    const step = e.hp < e.maxHp * 0.45 ? FAN_STEP.low : FAN_STEP.full,
      first = clamp(e.targetX + (e.volley % 4 ? -150 : 150), 80, W - 80);
    throwFan(e, first, step);
    // the second is thrown FAN_AFTER s later (everyStep)
    e.lateFan = { wait: FAN_AFTER, gap: first + (first < W / 2 ? step / 2 : -step / 2), step };
  } else {
    const speed = orbSpeed(),
      time = flightTime(e, speed);
    for (let i = 0; i < 3; i++) orb(e.x, throwY(e) - i * 46, (runHero().x - e.x) / (time + (i * 46) / speed), speed);
  }
}
/** 탑뷰: a fan of bullets aimed at where the hero was (7 below 45% health) */
function bulletVolley(e: Boss) {
  const speed = bulletSpeed(),
    originY = bulletY(e),
    aim = Math.atan2(e.targetY - originY, e.targetX - e.x),
    count = e.hp < e.maxHp * 0.45 ? 7 : 5;
  for (let i = 0; i < count; i++) {
    const a = aim + (i - (count - 1) / 2) * 0.23;
    G.hazards.push({
      kind: 'bullet',
      x: e.x,
      y: originY,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: 8,
      warn: 0,
      color: region().color,
    });
  }
}

export const FAN: BossPatternDef = {
  warn: 1.15,
  // (orbs: longer, so fan, burst and fan all come with the second fans' waits)
  attackTime: () => (throwsOrbs ? 1.5 : 1.2),
  volley: e => (throwsOrbs ? orbVolley(e) : bulletVolley(e)),
  // (orbs: after a fan, the wait is FAN_AFTER longer, so the next burst comes after its second fan, not with it)
  cadence: e => 0.4 + (throwsOrbs && e.volley % 2 ? FAN_AFTER : 0),
  everyStep: (e, dt) => {
    if (e.lateFan && (e.lateFan.wait -= dt) <= 0) {
      throwFan(e, e.lateFan.gap, e.lateFan.step);
      e.lateFan = undefined;
      e.cast = 0.32;
      present.ring(e.x, e.y + 40, region().color, 5, 38, 0.2);
    }
  },
};
