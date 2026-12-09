// 연출 공방 (effect studio, docs/fx-studio-plan.md): Claude and Codex make an effect's 안 here, show the user sheets
// of it, and tune it by its numbers until it is confirmed. It is a mode of the game page (`#fx` in the address):
// the hero, the enemies, the sky, the perspective and the 골드 are the game's own (its loaders, its renderer, its
// rules for rows and kills), so a change in the game shows in the next sheet without touching the studio. The game
// rules stand still here (G.mode 'fx'); the studio moves time itself, so every sheet is drawn the same way.
//   npm run fx -- shot <effect>   (fx-studio/cli.mjs) drives `window.__fx` below; open `#fx` in a browser for sliders.
import { G } from '../core/context';
import { $, H, W, canvas } from '../core/dom';
import { run } from '../core/run';
import { WORLD } from '../core/view';
import { start } from '../app/flow';
import { kill, spawnRow } from '../entities/enemies';
import { FX_EFFECTS } from '../fx/effects';
import { FX_PRESETS, variantParams } from '../fx/presets';
import { clearEffects, setOverride } from '../fx/runner';
import type { FxParams } from '../fx/types';
import { effects } from '../render/fx';
import { resetFx } from '../render/fx-state';
import { resetSpectacle } from '../render/spectacle';
import { clearPfx } from '../render/pfx';
import { project } from '../render/perspective';
import { draw } from '../render/renderer';
import { updatePickups } from '../systems/pickup-motion';
import type { Foe } from '../core/state-types';
import { HEROES } from '../data/heroes';
import type { HeroId } from '../data/roster';

/** the stages of a sheet: where in the field the kill happens (logical y of the row), and how many die */
export const SCENES = {
  /** the far line: where most kills happen (about 80% on S1, measured 2026-12-07) */
  far: { rows: [-40], crowd: false },
  mid: { rows: [110], crowd: false },
  near: { rows: [380], crowd: false },
  /** ten kills in a second over three rows */
  crowd: { rows: [-40, 60, 160], crowd: true },
} as const;
export type SceneName = keyof typeof SCENES;

let schedule: { at: number; e: Foe; done: boolean }[] = [];
let clock = 0;
const tiles: { canvas: HTMLCanvasElement; label: string; row: string }[] = [];

function hideDom() {
  const style = document.createElement('style');
  style.textContent =
    'body.fx-studio .shell > aside, body.fx-studio #game > :not(canvas) { display: none !important }' +
    ' body.fx-studio #fxPanel { display: block }';
  document.head.append(style);
  document.body.classList.add('fx-studio');
}
async function boot(opts: { stage?: number; hero?: string } = {}) {
  while (!G.loaded) await new Promise(r => setTimeout(r, 50));
  start();
  if (opts.stage) run().stage = opts.stage;
  if (opts.hero && opts.hero in HEROES) run().hero = opts.hero as HeroId;
  G.mode = 'fx';
  G.banner = null;
  hideDom();
  return true;
}
/** sets a stage up: rows of the stage's real enemies at the scene's depth, the effect (and its numbers) on kills */
function scene(name: SceneName, pick: { effect: string; params: FxParams } | null, lead = 0) {
  const sc = SCENES[name];
  G.enemies = [];
  G.hazards = [];
  G.pickups = [];
  G.shots = [];
  G.rows.clear();
  G.banner = null;
  // (each scene starts its 연속 처치 afresh, so no "10 연속!" from earlier scenes shows on a sheet)
  run().combo = 0;
  resetFx();
  resetSpectacle();
  clearEffects();
  clearPfx();
  setOverride('kill', pick);
  schedule = [];
  clock = 0;
  for (const y of sc.rows) {
    const before = G.enemies.length;
    spawnRow();
    for (const e of G.enemies.slice(before)) {
      e.y += y + 70;
      e.crystal = false;
    }
  }
  // (no 보물상자 in a sheet: they are their own moment)
  G.enemies = G.enemies.filter(e => !e.chest);
  const bats = G.enemies.filter(e => !e.boss);
  if (sc.crowd) bats.slice(0, 10).forEach((e, i) => schedule.push({ at: lead + i * 0.1, e, done: false }));
  else {
    const middle = bats.reduce((a, b) => (Math.abs(b.x - W / 2) < Math.abs(a.x - W / 2) ? b : a));
    schedule.push({ at: lead, e: middle, done: false });
  }
  draw();
  const t = schedule[0].e,
    p = project(t.x, t.y);
  return { x: p.x, y: p.y, size: (t.face ?? t.size) * WORLD * p.s };
}
/** moves time on by `ms` (in steps of about 1/60 s, shorter for slow motion): kills when due, the effects, the 골드;
 *  then draws */
function step(ms: number) {
  if (ms <= 0) return draw();
  const n = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < n; i++) {
    const dt = ms / 1000 / n;
    for (const k of schedule)
      if (!k.done && clock >= k.at - 1e-9) {
        k.done = true;
        kill(k.e);
      }
    clock += dt;
    G.time += dt;
    effects(dt);
    updatePickups(dt);
    G.enemies = G.enemies.filter(e => !e.dead);
  }
  draw();
}
/** keeps a piece of the canvas for a sheet (`scale` × its size) */
function tile(x: number, y: number, w: number, h: number, scale: number, label: string, row: string) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.imageSmoothingEnabled = false;
  g.drawImage(canvas, x, y, w, h, 0, 0, c.width, c.height);
  tiles.push({ canvas: c, label, row });
}
/** one piece of the canvas now, as a PNG data URL (frames of a GIF) */
function frame(x: number, y: number, w: number, h: number, scale: number) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.drawImage(canvas, x, y, w, h, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
/** the kept pieces as one sheet: a row per `row` name, a title line on top; returns a PNG data URL */
function sheet(title: string) {
  const rows = [...new Set(tiles.map(t => t.row))],
    gap = 8,
    head = 34,
    side = 120,
    cols = Math.max(...rows.map(r => tiles.filter(t => t.row === r).length)),
    tw = Math.max(...tiles.map(t => t.canvas.width)),
    th = Math.max(...tiles.map(t => t.canvas.height)),
    c = document.createElement('canvas');
  c.width = side + cols * (tw + gap);
  c.height = head + rows.length * (th + gap + 18);
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#f4f1ea';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#1b1720';
  g.font = 'bold 15px sans-serif';
  g.fillText(title, 8, 22);
  rows.forEach((r, ri) => {
    const y = head + ri * (th + gap + 18);
    g.font = 'bold 14px sans-serif';
    g.fillStyle = '#1b1720';
    g.fillText(r, 8, y + 20 + th / 2);
    tiles
      .filter(t => t.row === r)
      .forEach((t, ci) => {
        const x = side + ci * (tw + gap);
        g.drawImage(t.canvas, x, y + 16);
        g.font = '12px sans-serif';
        g.fillStyle = '#4a4452';
        g.fillText(t.label, x + 2, y + 12);
      });
  });
  tiles.length = 0;
  return c.toDataURL('image/png');
}
/** ms one frame of the field takes to draw now (a rough cost, wall clock) */
function cost(frames = 30) {
  const t0 = Date.now();
  for (let i = 0; i < frames; i++) draw();
  return (Date.now() - t0) / frames;
}
/** what the studio can play: every effect, its numbers and its 안 */
function catalog() {
  return Object.fromEntries(
    Object.values(FX_EFFECTS).map(d => [
      d.id,
      {
        title: d.title,
        moment: d.moment,
        params: FX_PRESETS[d.id]?.params ?? {},
        variants: FX_PRESETS[d.id]?.variants ?? {},
      },
    ]),
  );
}

const api = { boot, scene, step, tile, frame, sheet, cost, catalog, variantParams, H, W };
(window as unknown as { __fx: typeof api }).__fx = api;

// ---- in a browser by hand: a panel of sliders (the CLI drives `__fx` instead; navigator.webdriver is set then)
if (!navigator.webdriver) void openPanel();
async function openPanel() {
  await boot();
  const panel = document.createElement('div');
  panel.id = 'fxPanel';
  panel.style.cssText =
    'position:fixed;right:8px;top:8px;width:260px;max-height:96vh;overflow:auto;background:#151219ee;color:#eee;' +
    'font:12px sans-serif;padding:10px;border-radius:8px;z-index:99';
  document.body.append(panel);
  const all = catalog();
  let effect = Object.keys(all).find(id => id !== 'kill-legacy') ?? 'kill-legacy',
    variant = Object.keys(all[effect].variants)[0] ?? 'default',
    params: FxParams = variantParams(effect, variant),
    sceneName: SceneName = 'mid',
    playing = false,
    left = 0;
  const render = () => {
    const spec = all[effect].params;
    panel.innerHTML =
      `<b>연출 공방</b><br>연출 <select id="fxE">${Object.keys(all)
        .map(id => `<option ${id === effect ? 'selected' : ''}>${id}</option>`)
        .join('')}</select>` +
      ` 안 <select id="fxV">${Object.keys(all[effect].variants)
        .map(v => `<option ${v === variant ? 'selected' : ''}>${v}</option>`)
        .join('')}</select>` +
      `<br>무대 <select id="fxS">${Object.keys(SCENES)
        .map(s => `<option ${s === sceneName ? 'selected' : ''}>${s}</option>`)
        .join('')}</select>` +
      ` <button id="fxPlay">▶ 재생</button><hr>` +
      Object.entries(spec)
        .map(
          ([k, s]) =>
            `<label>${s.label} <b id="fxv-${k}">${params[k]}</b><br><input type="range" data-k="${k}" min="${s.min}" max="${s.max}" step="${s.step ?? 0.01}" value="${params[k]}" style="width:100%"></label><br>`,
        )
        .join('') +
      `<hr><small>값을 바꾼 뒤: npm run fx -- set ${effect} ${variant} 이름=값</small>`;
    ($('fxE') as HTMLSelectElement).onchange = e => {
      effect = (e.target as HTMLSelectElement).value;
      variant = Object.keys(all[effect].variants)[0];
      params = variantParams(effect, variant);
      render();
    };
    ($('fxV') as HTMLSelectElement).onchange = e => {
      variant = (e.target as HTMLSelectElement).value;
      params = variantParams(effect, variant);
      render();
    };
    ($('fxS') as HTMLSelectElement).onchange = e => (sceneName = (e.target as HTMLSelectElement).value as SceneName);
    ($('fxPlay') as HTMLButtonElement).onclick = () => {
      scene(sceneName, { effect, params });
      playing = true;
      left = 1200;
    };
    for (const input of panel.querySelectorAll('input[type=range]')) {
      (input as HTMLInputElement).oninput = e => {
        const el = e.target as HTMLInputElement;
        params[el.dataset.k!] = Number(el.value);
        $('fxv-' + el.dataset.k).textContent = el.value;
      };
    }
  };
  render();
  const loop = () => {
    if (playing) {
      step(1000 / 60);
      left -= 1000 / 60;
      if (left <= 0) playing = false;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
