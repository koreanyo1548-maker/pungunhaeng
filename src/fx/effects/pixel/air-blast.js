// 처치 펑: PixelFX's small-explosion (src/vendor/pixelfx/fx/explosions/small-explosion.js) made to burst in the air
// (2026-12-07, 사용자: "마지막에 검은 연기가 좀 이상해보이는데 … 양과 크기를 조금 줄이고 아래에서 위로 퍼지는 걸 사방으로
// 퍼지는 식으로"). The original is a ground blast: a smoke column rising from the floor, dust rolling along it, rocks
// and grit thrown up and landing, a scorch mark. An enemy dies in the air, so here there is no floor: the fire, sparks,
// embers and burning brands are the original's, and the smoke is tunable:
//   smoke      how much (× the original's)
//   smokeSize  how big each puff (×)
//   smokeLife  how long it lasts (×)
//   rise       how much it drifts up (1 the original's, 0 out every way alike)
// and so are the bits thrown out (sparks, embers, burning brands; "파편이 튀는 거리가 너무 넓어 좁게 하던가 파편을
// 줄여줘"):
//   debris       how many (×)
//   debrisReach  how far they, and the fireball's puffs, fly (× their speed)
//   brands       how many burning brands (×): on the ground they land and burn; here they fall on down the screen
//                (사용자: "마지막에 보면 파편 2,3개 정도가 멀리 튀는 거 있잖아")
// The particle recipe is adapted from Sprite Fusion's open-source explosion
// (https://www.spritefusion.com/pixel-art-vfx/explosion), MIT License, Copyright (c) 2026 Hugo Duprez, as the
// original says.
import { Particles, Lights, P, PF, Rng, fit, TAU, WHITE, rgb } from '../../../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Air blast',
  desc: 'small-explosion in the air: flash, shock rings, fire, sparks, embers, brands; smoke out every way.',
  size: [300, 300],
  origin: [150, 150],
  duration: 3,
  loop: false,
  fps: 30,
  options: {
    palette: ['#4a1712', '#c9281f', '#f2561d', '#ff8a2a', '#ffc23d', '#ffe26b', '#fff3a6', '#ffffff'],
    size: 1,
    seed: 7,
    smoke: 1,
    smokeSize: 1,
    smokeLife: 1,
    rise: 1,
    debris: 1,
    debrisReach: 1,
    brands: 1,
  },
};

const WARM = rgb(255, 176, 96);
// the upward pulls of the core (core/sim.js): smoke (big, small) and fire
const SMOKE_LIFT = 23,
  SMOKE_LIFT_SMALL = 16,
  FIRE_LIFT = 95;

export function create(o) {
  const F = fit(o.palette, 8),
    S = o.size,
    RAD = 18 * S,
    POWER = 0.9 * Math.pow(S, 0.8),
    R = new Rng(o.seed),
    up = o.rise,
    ps = new Particles({ rng: R, sparks: [F[6], F[5], F[3], F[2]] }),
    lights = new Lights(),
    flashes = [],
    rings = [],
    // puffs of smoke: fewer, smaller, shorter and (with rise < 1) less pulled up than the original's
    smoke = (x, y, vx, vy, life, col, size, delay, flag) => {
      ps.spawn(P.SMOKE, x, y, vx, vy, life * o.smokeLife, col, size * o.smokeSize, delay, flag);
      ps.list[ps.list.length - 1].tuned = true;
    },
    many = n => Math.round(n * o.smoke),
    bits = n => Math.round(n * o.debris),
    reach = o.debrisReach;

  flashes.push({ r: RAD * 1.05, life: 0.06, max: 0.06 });
  rings.push(
    { r0: RAD * 0.45, r1: RAD * 2.7, life: 0.34, max: 0.34, thick: 3, c: F[5] },
    { r0: RAD * 0.3, r1: RAD * 1.6, life: 0.22, max: 0.22, thick: 1.8, c: F[3] },
  );
  lights.add(0, 0, RAD * 3.4, WARM, 0.6 * POWER, 0.7);
  lights.add(0, 0, RAD * 1.6, WHITE, 0.6, 0.08);
  for (let i = 0; i < 5; i++)
    ps.spawn(
      P.FIRE,
      R.range(-2.5, 2.5),
      R.range(-2.5, 2.5),
      R.range(-20, 20),
      R.range(-40, -10) * up,
      R.range(0.18, 0.3),
      0,
      R.range(RAD * 0.4, RAD * 0.55),
    );
  // the fireball: puffs out every way; some (fewer with less smoke) leave smoke where they die
  for (let i = 0; i < Math.round(28 * POWER); i++) {
    const a = R.range(0, TAU),
      d = R.range(0, RAD * 0.55),
      sp = R.range(40, 210) * POWER * reach;
    ps.spawn(
      P.FIRE,
      Math.cos(a) * d,
      Math.sin(a) * d,
      Math.cos(a) * sp,
      Math.sin(a) * sp * (0.8 + 0.2 * (1 - up)) - 40 * up,
      R.range(0.55, 1.15),
      0,
      R.range(RAD * 0.22, RAD * 0.46),
      0,
      R.chance(0.45 * Math.min(1, o.smoke)) ? PF.SMOKES | PF.BIG : 0,
    );
  }
  for (let i = 0; i < many(5); i++) {
    const a = R.range(0, TAU),
      d = R.range(RAD * 0.1, RAD * 0.5);
    smoke(
      Math.cos(a) * d,
      Math.sin(a) * d,
      Math.cos(a) * 30,
      Math.sin(a) * (20 + 10 * (1 - up)) - 30 * up,
      R.range(0.9, 1.5),
      rgb(34, 29, 38),
      R.range(RAD * 0.15, RAD * 0.26),
      R.range(0.06, 0.2),
      PF.BIG,
    );
  }
  // the original's column of fire thrown straight up; out every way as `rise` goes to 0
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + R.range(-Math.PI, Math.PI) * (1 - up),
      sp = R.range(100, 180) * reach;
    ps.spawn(
      P.FIRE,
      R.range(-RAD * 0.25, RAD * 0.25),
      0,
      Math.cos(a) * sp,
      Math.sin(a) * sp,
      R.range(0.8, 1.3),
      0,
      R.range(RAD * 0.24, RAD * 0.36),
      R.range(0, 0.1),
      R.chance(0.6 * Math.min(1, o.smoke)) ? PF.SMOKES | PF.BIG : 0,
    );
  }
  for (let i = 0; i < many(10 * POWER); i++) {
    const a = R.range(0, TAU),
      d = R.range(0, RAD * 0.7),
      sp = R.range(15, 100);
    smoke(
      Math.cos(a) * d,
      Math.sin(a) * d,
      Math.cos(a) * sp,
      Math.sin(a) * sp * (0.6 + 0.4 * (1 - up)) - 35 * up,
      R.range(1.8, 2.8),
      0,
      R.range(RAD * 0.26, RAD * 0.44),
      R.range(0.12, 0.45),
      PF.BIG,
    );
  }
  for (let i = 0; i < bits(80 * POWER); i++) {
    const a = R.range(0, TAU),
      sp = R.range(140, 380) * POWER * reach;
    ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp - 70 * reach, R.range(0.18, 0.6));
  }
  for (let i = 0; i < bits(40 * POWER); i++) {
    const a = R.range(0, TAU),
      sp = R.range(30, 150) * reach;
    ps.spawn(
      P.EMBER,
      Math.cos(a) * RAD * 0.4,
      Math.sin(a) * RAD * 0.4,
      Math.cos(a) * sp,
      Math.sin(a) * sp - 75 * reach,
      R.range(1.2, 2.6),
      F[3],
    );
  }
  for (let i = 0; i < Math.round(R.range(9, 14) * Math.max(0, POWER - 0.55) * o.brands); i++) {
    const a = -Math.PI / 2 + R.range(-1.35, 1.35),
      sp = R.range(170, 330) * reach;
    ps.spawn(P.BRAND, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.7, 1.3));
  }

  return {
    update(dt) {
      for (const a of [flashes, rings])
        for (let i = a.length - 1; i >= 0; i--) if ((a[i].life -= dt) <= 0) a.splice(i, 1);
      ps.update(dt);
      for (const q of ps.list) {
        if (q.delay > 0) continue;
        // smoke a FIRE puff left behind as it died: the same changes as the puffs above
        if (q.k === P.SMOKE && !q.tuned) {
          q.tuned = true;
          q.size *= o.smokeSize;
          q.life = q.max = q.max * o.smokeLife;
        }
        // the core pulls smoke and fire up; give back all but `rise` of it
        if (q.k === P.SMOKE) q.vy += (q.flag & PF.BIG ? SMOKE_LIFT : SMOKE_LIFT_SMALL) * (1 - up) * dt;
        else if (q.k === P.FIRE) q.vy += FIRE_LIFT * (1 - up) * dt;
      }
      lights.update(dt);
    },
    drawBack(p) {
      ps.draw(p, 'back');
    },
    draw(p) {
      ps.draw(p, 'front');
      for (const f of flashes) {
        const k2 = f.life / f.max,
          r = f.r * (0.8 + 0.2 * k2);
        p.circle(0, 0, r + 1.2, F[2]);
        p.circle(0, 0, r, k2 > 0.45 ? F[6] : F[5]);
        p.circle(0, 0, r * 0.6, k2 > 0.45 ? WHITE : F[6]);
      }
      for (const r of rings) {
        const k2 = r.life / r.max,
          e = 1 - Math.pow(k2, 3);
        p.ring(0, 0, r.r0 + (r.r1 - r.r0) * e, Math.max(1, r.thick * k2 + 0.4), r.c, Math.min(1, k2 * 1.6));
      }
      lights.draw(p);
    },
  };
}
