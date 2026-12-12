// 동등성 검사 (리팩토링 안전망, docs/archive/refactor-audit.md 0단계, 2026-12-04): two builds play the same scenarios with
// the same seed, the same synthetic clock and the same scripted input, and their game state is compared every second
// of game time. Any difference means the builds do not play the same. A refactoring PR must pass this against main.
//
//   node tests/equivalence/run.mjs --base origin/main     builds that ref and this checkout (single file) and compares
//   node tests/equivalence/run.mjs a.html b.html           compares two builds already made
//   options: --only <name,...> (scenarios), --no-pixels (skip the canvas check), --seed <n>
//
// What is compared, every second: mode, scene phase, stage, score, kills, 골드, hp, combo, 스침, time, the hero's place,
// the 권능 held, and a hash of every enemy, hazard, shot and pickup (place, health, kind). With pixels (the default),
// a hash of the canvas every 5 s too: drawing uses its own random stream, so a pure refactoring draws the same.
// Scenarios cover both views (원근 the default, 탑뷰 #view=top), a ground stage (S1) and a sky stage (S4), the boss
// fight (S1, S2, and below 45% health) and a run holding 권능. The hero is in god mode (99 health) so every run lasts.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { openGame } from '../lib/harness.mjs';

const SCENARIOS = [
  { name: 'ref-s1', view: 'ref', stage: 0, hero: 0, seconds: 60 },
  { name: 'top-s1', view: 'top', stage: 0, hero: 0, seconds: 60 },
  { name: 'ref-s4-sky', view: 'ref', stage: 3, hero: 1, seconds: 60 },
  { name: 'ref-s1-skills', view: 'ref', stage: 0, hero: 2, seconds: 45, skills: ['grimja', 'eogeom', 'gitan'] },
  { name: 'ref-boss-s1', view: 'ref', stage: 0, hero: 0, seconds: 40, boss: true },
  { name: 'ref-boss-s2', view: 'ref', stage: 1, hero: 3, seconds: 40, boss: true },
  { name: 'top-boss-s1', view: 'top', stage: 0, hero: 0, seconds: 40, boss: true },
  // the boss below 45% health (its denser fan, 7 bullets): its health is held there
  { name: 'ref-boss-low', view: 'ref', stage: 0, hero: 0, seconds: 30, boss: true, low: true },
  { name: 'top-boss-low', view: 'top', stage: 0, hero: 0, seconds: 30, boss: true, low: true },
];

const args = process.argv.slice(2),
  opt = name => {
    const i = args.indexOf(name);
    return i >= 0 ? args.splice(i, 2)[1] : undefined;
  },
  flag = name => {
    const i = args.indexOf(name);
    if (i >= 0) args.splice(i, 1);
    return i >= 0;
  };
const base = opt('--base'),
  only = opt('--only')?.split(','),
  seed = Number(opt('--seed') ?? 21),
  pixels = !flag('--no-pixels');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');

/** build `ref` in a temporary worktree (its own checkout, this checkout's node_modules) and this checkout */
function buildBoth(ref) {
  const dir = mkdtempSync(path.join(tmpdir(), 'equiv-base-'));
  const run = (cmd, a, cwd) => execFileSync(cmd, a, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
  run('git', ['worktree', 'add', '--quiet', '--detach', dir, ref], root);
  symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'));
  run('npx', ['vite', 'build', '--mode', 'single', '--logLevel', 'error'], dir);
  run('npx', ['vite', 'build', '--mode', 'single', '--logLevel', 'error'], root);
  return {
    a: path.join(dir, 'dist-single/index.html'),
    b: path.join(root, 'dist-single/index.html'),
    done: () => {
      run('git', ['worktree', 'remove', '--force', dir], root);
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** in the page: the state compared (numbers rounded, lists hashed) */
const snapshot = () => {
  const g = window.__g,
    s = g.state,
    p = g.player,
    r = n => (typeof n === 'number' ? Math.round(n * 100) : n);
  const hash = list => {
    let h = 2166136261;
    const text = list.join(';');
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return `${list.length}:${(h >>> 0).toString(16)}`;
  };
  return {
    mode: g.mode,
    scene: g.scene,
    phase: s.phase,
    stage: s.stage,
    score: Math.round(s.score),
    kills: s.kills,
    coins: s.coins,
    hp: p.hp,
    combo: s.combo,
    grazes: s.grazes,
    distance: Math.round(s.distance),
    player: [r(p.x), r(p.y)],
    skills: s.skills.map(x => `${x.id}${x.level}`).join(','),
    enemies: hash(g.enemies.map(e => [r(e.x), r(e.y), r(e.hp), e.boss ? e.action + e.pattern : e.type].join(','))),
    hazards: hash(g.hazards.map(h => [h.kind, r(h.x), r(h.y), r(h.warn)].join(','))),
    shots: hash(g.shots.map(x => [r(x.x), r(x.y), r(x.damage)].join(','))),
    pickups: hash(g.pickups.map(x => [x.kind, r(x.x), r(x.y)].join(','))),
  };
};
/** in the page: a hash of the canvas pixels */
const canvasHash = () => {
  const c = document.getElementById('canvas'),
    d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 2166136261;
  for (let i = 0; i < d.length; i += 4) h = Math.imul(h ^ (d[i] | (d[i + 1] << 8) | (d[i + 2] << 16)), 16777619);
  return (h >>> 0).toString(16);
};

async function play(file, sc, browser) {
  const g = await openGame(file, { browser, seed, hash: `&view=${sc.view}` });
  await g.hero(sc.hero);
  await g.setOut(sc.stage);
  await g.step(2);
  await g.eval(
    ([skills, boss]) => {
      const G = window.__g;
      G.god();
      for (const id of skills) G.learn(id);
      if (boss) {
        G.state.crystals.placed = 6;
        G.skipFlight();
      }
    },
    [sc.skills ?? [], !!sc.boss],
  );
  const out = { snaps: [], pixels: [] };
  let held = null,
    picks = 0;
  // ticks of 0.1 s (6 frames)
  for (let k = 0; k < sc.seconds * 10;) {
    if (sc.low)
      await g.eval(() => {
        const b = window.__g.enemies.find(e => e.boss);
        if (b && b.hp > b.maxHp * 0.4) b.hp = b.maxHp * 0.4;
      });
    const mode = await g.mode();
    if (mode === 'result') break;
    if (mode === 'choice') {
      // a choice (권능 결정체 and the like): the first enabled card
      if (++picks > 50) throw new Error(`${sc.name}: stuck on a choice`);
      await g.eval(() => {
        const el =
          document.querySelector('#choice .act') || document.querySelector('#choice button.card:not([disabled])');
        el?.click();
      });
      await g.step(1);
      continue;
    }
    // input: left 0.7 s, right 0.7 s, still 0.7 s; 필살기 now and then
    const want = Math.floor(k / 7) % 3 === 0 ? 'ArrowLeft' : Math.floor(k / 7) % 3 === 1 ? 'ArrowRight' : null;
    if (want !== held) {
      if (held) await g.page.keyboard.up(held);
      if (want) await g.page.keyboard.down(want);
      held = want;
    }
    if (k % 97 === 50) await g.key(' ');
    await g.step(6);
    k++;
    if (k % 10 === 0) out.snaps.push(await g.eval(snapshot));
    if (pixels && k % 50 === 0) out.pixels.push(await g.eval(canvasHash));
  }
  out.errors = g.errors;
  await g.page.close();
  return out;
}

const build = base ? buildBoth(base) : null;
const [A, B] = build ? [build.a, build.b] : args;
if (!A || !B || !existsSync(A) || !existsSync(B)) {
  console.error('usage: node tests/equivalence/run.mjs --base <ref>   or   run.mjs <a.html> <b.html>');
  process.exit(2);
}
const [ba, bb] = await Promise.all([chromium.launch(), chromium.launch()]);
let failed = 0;
try {
  for (const sc of SCENARIOS.filter(s => !only || only.includes(s.name))) {
    const [ra, rb] = await Promise.all([play(A, sc, ba), play(B, sc, bb)]);
    const problems = [];
    if (ra.errors.length || rb.errors.length) problems.push(`page errors: A ${ra.errors} / B ${rb.errors}`);
    const n = Math.max(ra.snaps.length, rb.snaps.length);
    for (let i = 0; i < n && problems.length < 1; i++) {
      const a = ra.snaps[i],
        b = rb.snaps[i];
      if (JSON.stringify(a) === JSON.stringify(b)) continue;
      const keys = Object.keys({ ...a, ...b }).filter(key => JSON.stringify(a?.[key]) !== JSON.stringify(b?.[key]));
      problems.push(
        `state differs at ${i + 1} s: ${keys.map(key => `${key} A=${JSON.stringify(a?.[key])} B=${JSON.stringify(b?.[key])}`).join(', ')}`,
      );
    }
    const px = ra.pixels.findIndex((h, i) => h !== rb.pixels[i]);
    if (!problems.length && px >= 0) problems.push(`canvas differs at ${(px + 1) * 5} s (state the same)`);
    const last = ra.snaps.at(-1) ?? {};
    if (problems.length) {
      failed++;
      console.log(`DIFF ${sc.name}: ${problems.join('; ')}`);
    } else
      console.log(
        `SAME ${sc.name}: ${ra.snaps.length} s, score ${last.score}, kills ${last.kills}, phase ${last.phase}` +
          (pixels ? `, ${ra.pixels.length} canvas checks` : ''),
      );
  }
} finally {
  await Promise.all([ba.close(), bb.close()]);
  build?.done();
}
process.exit(failed ? 1 : 0);
