// How an enemy carrying a 권능 결정체 looks (systems/crystal.ts), with Codex's art (core/crystal-art.ts, #71):
//   - the aura loop behind it (120 px, 4 fps; reduced motion holds the first frame),
//   - the crystal above its head (32 px, bobbing),
//   - when it is killed, the crystal flies to the hero on a curve and bursts there (CRYSTAL_FLIGHT s).
// The crystal is taken the moment the enemy dies; its 권능 choice opens when the flight ends (systems/crystal.ts). The
// curve's random bend uses the effect stream. Until the art has loaded, the old shapes are drawn in code.
import { runHero } from '../core/run';
import type { Foe } from '../core/state-types';
import { G } from '../core/context';
import { ctx, reduced } from '../core/dom';
import { fxRnd } from '../core/math';
import { CRYSTAL_AURA_FPS, CRYSTAL_AURA_SIZE, CRYSTAL_GEM_SIZE, crystalAura, crystalGem } from '../core/crystal-art';
import { CRYSTAL_COLOR, CRYSTAL_FLIGHT } from '../systems/crystal';
import { burst, ring } from './fx';
import { project } from './perspective';

type Flight = { x: number; y: number; bend: number; age: number };
const flights: Flight[] = [];

/** the aura behind the enemy */
export function drawCrystalAura(e: Foe) {
  const frame = reduced ? 0 : Math.floor(G.time * CRYSTAL_AURA_FPS) % 4,
    im = crystalAura[frame];
  if (im) {
    const s = CRYSTAL_AURA_SIZE;
    ctx.drawImage(im, e.x - s / 2, e.y - s / 2, s, s);
    return;
  }
  // before the art has loaded: a violet ring
  ctx.save();
  ctx.strokeStyle = CRYSTAL_COLOR;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.size * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** the crystal above the enemy */
export function drawCrystalMark(e: Foe) {
  const bob = reduced ? 0 : Math.sin(G.time * 4) * 3;
  drawGem(e.x, e.y - e.size * 0.55 - 12 + bob, CRYSTAL_GEM_SIZE, 1);
}

function drawGem(x: number, y: number, size: number, alpha: number, flying = false) {
  // (원근 시점 테스트: a flying gem is drawn at its projected place; one on an enemy is already inside its transform)
  if (flying) {
    const p = project(x, y);
    ((x = p.x), (y = p.y), (size *= p.s));
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (crystalGem) ctx.drawImage(crystalGem, x - size / 2, y - size / 2, size, size);
  else {
    // before the art has loaded: a diamond
    const w = size * 0.3,
      h = size * 0.42;
    ctx.fillStyle = '#efe6ff';
    ctx.strokeStyle = '#7b5cff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x - w, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** The crystal of a killed enemy starts its flight to the hero (systems/crystal.ts gainCrystal). */
export function startCrystalFlight(x: number, y: number) {
  if (flights.length >= 6) flights.shift();
  // the curve bends to one side or the other (effect stream: no gameplay random is used)
  flights.push({ x, y, bend: fxRnd(-1, 1) < 0 ? -1 : 1, age: 0 });
  ring(x, y, CRYSTAL_COLOR, 10, 90, 0.4);
}

/** Moves the flights on; one that reaches the hero bursts there. */
export function updateCrystalFlights(dt: number) {
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i];
    f.age += dt;
    if (f.age >= CRYSTAL_FLIGHT) {
      flights.splice(i, 1);
      if (!G.player) continue;
      ring(runHero().x, runHero().y, CRYSTAL_COLOR, 12, 110, 0.45);
      ring(runHero().x, runHero().y, '#efe6ff', 6, 70, 0.3);
      burst(runHero().x, runHero().y - 10, CRYSTAL_COLOR, reduced ? 6 : 14, 220);
    }
  }
}

/** where a flight is at time t (0 to 1): a curve from the enemy to the hero, easing in as it closes */
function flightAt(f: Flight, t: number) {
  const tx = runHero().x,
    ty = runHero().y - 10,
    k = t * t * (3 - 2 * t),
    // the bend: sideways at the start, none at the end
    side = Math.sin(Math.PI * t) * 70 * f.bend;
  return { x: f.x + (tx - f.x) * k + side, y: f.y + (ty - f.y) * k - Math.sin(Math.PI * t) * 30 };
}

/** The flights: the crystal with a short fading trail, shrinking a little as it is taken in. */
export function drawCrystalFlights() {
  if (!flights.length || !G.player) return;
  for (const f of flights) {
    const t = Math.min(1, f.age / CRYSTAL_FLIGHT);
    if (!reduced)
      for (const back of [0.18, 0.12, 0.06]) {
        const tt = Math.max(0, t - back),
          p = flightAt(f, tt);
        drawGem(p.x, p.y, CRYSTAL_GEM_SIZE * 0.8, 0.25 * (1 - back * 4), true);
      }
    const p = flightAt(f, t);
    drawGem(p.x, p.y, CRYSTAL_GEM_SIZE * (1.25 - 0.45 * t), 1, true);
  }
}

export function clearCrystalFlights() {
  flights.length = 0;
}
