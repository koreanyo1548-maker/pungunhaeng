// Balance measurement (2026-12-09, 사용자: "밸런스 테스트로 돌려보면서 적절함을 찾자. 스테이지 한개만"): a bot plays
// whole stages in the perspective view (the game's default) on the synthetic clock, with fixed seeds, at chosen hero
// levels and with chosen "hands", and reports how often it clears, where and why it falls.
//
// What the bot does, like a player who reads the field:
//   - each row: stands under a slot it can break before the row reaches the hero's line (an open lane first, then the
//     weakest slot it can kill in time; a 권능 결정체 slot when it can), else under the latest-arriving slot;
//   - dodges every hazard (운석 while warned and falling, boss orbs and stones, the 정예 적) by where it will be when it
//     crosses the hero's line; in the boss fight stays under the boss when it is safe;
//   - uses 필살기 when a hit is about to come and there is no safe place;
//   - takes the first 권능 offered (the 권능 are left as they are).
// Its hands (--hands): how often it looks again (reaction), how far off it stands (aim), and how often it misreads a
// moment (a wrong place for a short while). `sharp` is a near-perfect player, `human` a careful one, `sloppy` a careless
// one. Numbers are for comparing settings, not for how the game feels (docs/workflow.md 8장: the user's play decides).
//
// usage: node tests/sim/balance.mjs [build.html] [--runs N] [--parallel P] [--seed S] [--stage 1]
//          [--levels 1,5,10] [--hands sharp,human,sloppy] [--hero pungun] [--god] [--json out.json]
import { writeFileSync } from 'node:fs';
import { DEFAULT_BUILD, launch, openGame } from '../lib/harness.mjs';

const args = process.argv.slice(2);
const val = (name, def) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : def;
};
const file = args.find((a, i) => a.endsWith('.html') && !args[i - 1]?.startsWith('--')) || DEFAULT_BUILD;
const runs = Number(val('runs', 6)),
  parallel = Number(val('parallel', 4)),
  baseSeed = Number(val('seed', 5000)),
  stage = Number(val('stage', 1)),
  hero = val('hero', 'pungun'),
  levels = val('levels', '1').split(',').map(Number),
  handsList = val('hands', 'human').split(','),
  god = args.includes('--god'),
  jsonOut = val('json', ''),
  // which 권능 the bot takes: the first card, the last, or one at random (the bot's own random, by seed)
  pick = val('pick', 'first'),
  // other numbers to try, e.g. --set STAGES.0.health=1,BASELINE.shower.count=3 (debug only, nothing is saved)
  sets = (val('set', '') || '')
    .split(',')
    .filter(Boolean)
    .map(kv => kv.split('='));

const HANDS = {
  // look again every `think` frames (60 a second), stand up to `aim` px off, misread `slip` of the moments for `slipFor` s
  sharp: { think: 2, aim: 0, slip: 0, slipFor: 0 },
  human: { think: 10, aim: 8, slip: 0.01, slipFor: 0.25 },
  sloppy: { think: 16, aim: 16, slip: 0.03, slipFor: 0.35 },
};

// Runs inside the page.
const botScript = ([hands, pick]) => {
  const g = window.__g;
  const H = hands;
  const PLAYER_Y = 654,
    SLAB = 16,
    W = 480,
    SHOTS_PER_S = 8;
  let seed = window.__g.seed * 7919 + 17;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const last = new WeakMap();
  const sim = (window.__sim = {
    hits: [],
    blasts: 0,
    slips: 0,
    phase: { flight: 0, boss: 0 },
    frames: 0,
    slipLeft: 0,
    slipX: 0,
    wait: 0,
  });

  /** an object's speed along the field and across it, from where it was when the bot last looked */
  const motion = o => {
    const p = last.get(o),
      now = { x: o.x, y: o.y, t: g.state.elapsed };
    last.set(o, now);
    if (!p || now.t <= p.t) return { vy: o.vy ?? 0, vx: o.vx ?? 0 };
    return { vy: (now.y - p.y) / (now.t - p.t), vx: (now.x - p.x) / (now.t - p.t) };
  };

  /** every thing that can touch the hero, with when it crosses the hero's line and where it is then */
  const threats = () => {
    const out = [],
      P = g.player;
    for (const e of g.enemies) {
      if (e.dead) continue;
      if (e.boss) {
        // its dive: the boss's own body coming at the hero
        const m = motion(e);
        if (m.vy > 40 && e.y < P.y + SLAB)
          out.push({
            kind: 'boss',
            t: Math.max(0, (P.y - SLAB - e.y) / m.vy),
            x: e.x,
            w: g.touchWidth(e),
            hp: Infinity,
          });
        continue;
      }
      const m = motion(e),
        vy = Math.max(m.vy, 1);
      if (e.y > P.y + SLAB) continue;
      const t = (P.y - SLAB - e.y) / vy;
      out.push({
        kind: e.elite ? 'elite' : 'row',
        e,
        t: Math.max(0, t),
        x: e.x + (e.fly ? m.vx * Math.min(t, 0.6) : 0),
        w: g.touchWidth(e),
        hp: e.elite ? Infinity : e.hp,
        crystal: !!e.crystal,
      });
    }
    for (const h of g.hazards) {
      const m = motion(h),
        warn = h.warn ?? 0;
      if (h.y > P.y + SLAB) continue;
      // (a warned 운석 waits, then falls from where it is at its own speed)
      const vy = warn > 0 ? g.fallSpeed(h) : Math.max(m.vy, h.vy ?? 0);
      const t = (warn > 0 ? warn : 0) + (vy > 1 ? (P.y - SLAB - h.y) / vy : 9);
      out.push({
        kind: h.kind,
        t: Math.max(0, t),
        x: h.x + (h.vx ?? m.vx) * Math.max(0, t),
        w: g.touchWidth(h, true),
        hp: Infinity,
      });
    }
    return out;
  };

  /** seconds the hero needs to break a slot of `hp`: its shots, and getting under it */
  const killTime = (hp, dx) => hp / (g.stats.attack * SHOTS_PER_S) + 0.12 + Math.min(0.35, Math.abs(dx) / 1400);

  /** where to stand: the place nearest the wish that nothing touches within the next second */
  function decide() {
    const P = g.player,
      all = threats(),
      boss = g.enemies.find(e => e.boss && !e.dead);
    // the next row (the slots that will cross the hero's line first), by its id
    const rows = new Map();
    for (const th of all) if (th.kind === 'row') (rows.get(th.e.row) ?? rows.set(th.e.row, []).get(th.e.row)).push(th);
    const next = [...rows.values()].sort((a, b) => Math.min(...a.map(s => s.t)) - Math.min(...b.map(s => s.t)))[0];
    let wish = boss ? boss.x : P.x;
    const breakable = new Set();
    if (next) {
      const lanes = [0, 1, 2, 3, 4].map(i => 48 + i * 96);
      // an open lane: no slot of the row touches it
      const open = lanes.filter(x => !next.some(s => Math.abs(s.x - x) < s.w));
      const killable = next
        .filter(s => killTime(s.hp, s.x - P.x) < s.t)
        .sort(
          (a, b) => Number(b.crystal) - Number(a.crystal) || a.hp - b.hp || Math.abs(a.x - P.x) - Math.abs(b.x - P.x),
        );
      if (killable[0]?.crystal) wish = killable[0].x;
      else if (open.length) wish = open.sort((a, b) => Math.abs(a - P.x) - Math.abs(b - P.x))[0];
      else if (killable.length) wish = killable[0].x;
      else wish = next.sort((a, b) => a.hp - b.hp)[0].x;
      for (const s of killable) breakable.add(s.e);
      if (!open.length && killable.length) breakable.add(killable[0].e);
    } else if (!boss) {
      const ahead = g.enemies.filter(e => !e.dead && !e.boss && e.y < P.y).sort((a, b) => b.y - a.y);
      if (ahead[0]) wish = ahead[0].x;
    }
    // danger of standing at x: the soonest thing that would touch the hero there (a slot it will break does not count
    // when the hero stands under it)
    const danger = x => {
      let soon = Infinity;
      for (const th of all) {
        if (th.t > 1.1) continue;
        if (Math.abs(th.x - x) >= th.w + 6) continue;
        if (th.kind === 'row' && breakable.has(th.e) && Math.abs(th.e.x - x) < 14) continue;
        soon = Math.min(soon, th.t);
      }
      return soon;
    };
    // getting there: the hero passes every place between, about 1,400 px a second; something landing on the way while
    // it passes blocks the way
    const blocked = x => {
      const lo = Math.min(x, P.x),
        hi = Math.max(x, P.x);
      for (const th of all) {
        if (th.x + th.w < lo || th.x - th.w > hi) continue;
        if (th.kind === 'row' && breakable.has(th.e)) continue;
        const pass = Math.abs(Math.min(hi, Math.max(lo, th.x)) - P.x) / 1400 + 0.05;
        if (th.t < pass + 0.08) return true;
      }
      return false;
    };
    let best = null;
    for (let x = 24; x <= W - 24; x += 6) {
      const d = danger(x);
      const score =
        (d === Infinity ? 0 : 1000 + (2 - Math.min(2, d)) * 500) +
        Math.abs(x - wish) * 0.6 +
        (x !== Math.round(P.x) && blocked(x) ? 3000 : 0) +
        // keep to the place chosen while it is as good (no flipping between two)
        (sim.goal !== undefined && Math.abs(x - sim.goal) > 12 ? 25 : 0);
      if (!best || score < best.score) best = { x, score, d };
    }
    sim.goal = best.x;
    // 필살기: a hit is coming and there is nowhere safe
    if (best.d < 0.35 && g.state.bombs > 0 && g.player.inv <= 0) {
      const button = document.getElementById('blast');
      if (button && !button.disabled) {
        button.click();
        sim.blasts++;
      }
    }
    sim.lastDecision = { wish: Math.round(wish), x: best.x, d: +best.d.toFixed(2), t: +g.state.elapsed.toFixed(2) };
    if (window.__trace) {
      (sim.trace ??= []).push({
        t: +g.state.elapsed.toFixed(2),
        px: Math.round(P.x),
        here: +danger(P.x).toFixed(2),
        to: best.x,
        d: +best.d.toFixed(2),
        wish: Math.round(wish),
        hz: all.filter(th => th.kind === 'meteor').map(th => [Math.round(th.x), +th.t.toFixed(2)]),
      });
      if (sim.trace.length > 40) sim.trace.shift();
    }
    return best.x;
  }

  const choose = () => {
    const cards = [...document.querySelectorAll('#choice button.card')].filter(c => !c.disabled);
    const i = pick === 'last' ? cards.length - 1 : pick === 'random' ? Math.floor(rand() * cards.length) : 0;
    (cards[i] || document.querySelector('#choice button.card'))?.click();
    document.getElementById('formationConfirm')?.click();
  };

  window.__runBot = frames => {
    for (let i = 0; i < frames; i++) {
      if (g.mode === 'result') return 'result';
      if (g.mode === 'choice') choose();
      if (g.mode === 'play') {
        const s = g.state;
        if (s.phase === 'boss') sim.phase.boss += 1 / 60;
        else sim.phase.flight += 1 / 60;
        if (sim.frames % H.think === 0) {
          let x = decide();
          if (sim.slipLeft > 0) {
            sim.slipLeft -= H.think / 60;
            x = sim.slipX;
          } else if (rand() < H.slip) {
            // a misread moment: it goes the wrong way for a short while
            sim.slips++;
            sim.slipLeft = H.slipFor;
            sim.slipX = Math.max(24, Math.min(W - 24, x + (rand() < 0.5 ? -1 : 1) * (60 + rand() * 80)));
            x = sim.slipX;
          }
          g.player.target = Math.max(24, Math.min(W - 24, x + (rand() * 2 - 1) * H.aim));
        }
      }
      const hp = g.player?.hp;
      window.__step(1);
      sim.frames++;
      if (g.player && hp !== undefined && g.player.hp < hp) {
        // what hurt: the thing at the hero's line nearest across
        const P = g.player,
          near = [
            ...g.hazards.map(h => ({ kind: h.kind, d: Math.abs(h.x - P.x) + Math.abs(h.y - P.y) * 0.3 })),
            ...g.enemies
              .filter(e => !e.dead)
              .map(e => ({
                kind: e.boss ? 'boss' : e.elite ? 'elite' : e.chest ? 'chest' : 'row',
                d: Math.abs(e.x - P.x) + Math.abs(e.y - P.y) * 0.3,
              })),
          ].sort((a, b) => a.d - b.d)[0];
        sim.hits.push({
          t: Math.round(g.state.elapsed),
          phase: g.state.phase,
          step: g.state.phase === 'boss' ? 'boss' : Math.min(6, Math.floor((g.state.distance / g.stageLength) * 6) + 1),
          cause: near?.kind ?? '?',
          x: Math.round(P.x),
          target: Math.round(P.target),
          near: g.hazards.map(h => ({
            k: h.kind,
            x: Math.round(h.x),
            y: Math.round(h.y),
            warn: +(h.warn ?? 0).toFixed(2),
            w: Math.round(g.touchWidth(h, true)),
          })),
          row: g.enemies
            .filter(e => !e.dead && !e.boss && Math.abs(e.y - P.y) < 80)
            .map(e => ({ x: Math.round(e.x), y: Math.round(e.y), hp: Math.round(e.hp) })),
          last: sim.lastDecision,
          trace: sim.trace?.slice(),
        });
      }
    }
    return g.mode;
  };
};

async function oneRun(browser, { level, hands, seed }) {
  const g = await openGame(file, { browser, seed, roster: false, hash: '&view=ref' });
  // the hero at `level`, no gear
  await g.eval(
    ([hero, level]) => {
      const p = window.__g.profile;
      window.__g.loadProfile({
        ...p,
        heroes: { ...p.heroes, [hero]: Math.max(1, p.heroes[hero]) },
        levels: { ...p.levels, [hero]: level },
        formation: [hero],
        stages: Math.max(p.stages, stage),
      });
    },
    [hero, level],
  );
  await g.eval(sets => {
    for (const [path, v] of sets) {
      const keys = path.split('.'),
        last = keys.pop();
      let o = window.__g.data;
      for (const k of keys) o = o[k];
      o[last] = JSON.parse(v);
    }
  }, sets);
  await g.eval(() => document.getElementById('modeStage')?.click());
  await g.setOut(stage - 1);
  await g.step(2);
  await g.eval(botScript, [HANDS[hands], pick]);
  if (process.env.TRACE) await g.eval(() => (window.__trace = true));
  await g.eval(() => (window.__g.stageLength = window.__g.stageDistance));
  if (god) await g.eval(() => window.__g.god());
  const t0 = Date.now();
  let mode = '';
  for (let k = 0; k < 200 && mode !== 'result'; k++) mode = await g.eval(n => window.__runBot(n), 900);
  const r = await g.eval(() => {
    const s = window.__g.state;
    return {
      sim: window.__sim,
      hero: s.hero,
      level: s.meta?.levels?.[s.hero],
      attack: window.__g.stats.attack,
      victory: !!s.victory,
      phase: s.phase,
      distance: Math.round(s.distance),
      skills: s.skills.map(k => k.id + k.level),
      score: Math.round(s.score),
      kills: s.kills,
      elapsed: Math.round(s.elapsed),
    };
  });
  r.wall = Math.round((Date.now() - t0) / 1000);
  Object.assign(r, { want: level, hands, seed, errors: g.errors });
  await g.page.close();
  return r;
}

const browser = await launch();
const jobs = [];
for (const level of levels)
  for (const hands of handsList) for (let i = 0; i < runs; i++) jobs.push({ level, hands, seed: baseSeed + i });
const results = [];
for (let i = 0; i < jobs.length; i += parallel) {
  const batch = await Promise.all(jobs.slice(i, i + parallel).map(j => oneRun(browser, j)));
  results.push(...batch);
  for (const r of batch) {
    const end = r.sim.hits.at(-1);
    console.log(
      `Lv${r.want} ${r.hands} seed ${r.seed}: ${r.victory ? 'CLEAR' : `fall at ${end ? `step ${end.step} (${end.cause}, ${end.t}s)` : r.phase}`}` +
        ` | flight ${Math.round(r.sim.phase.flight)}s boss ${Math.round(r.sim.phase.boss)}s, attack ${r.attack}, 필살기 ${r.sim.blasts}, slips ${r.sim.slips}, hits ${r.sim.hits.length}` +
        ` | ${r.skills.join(' ')} | ${r.wall}s wall${r.errors.length ? ' ERRORS ' + r.errors.join(' | ') : ''}`,
    );
  }
}
await browser.close();

console.log(
  `\nsummary (clears / runs, where the falls were)${sets.length ? ' with ' + sets.map(s => s.join('=')).join(', ') : ''}`,
);
for (const level of levels)
  for (const hands of handsList) {
    const rs = results.filter(r => r.want === level && r.hands === hands),
      falls = rs.filter(r => !r.victory).map(r => r.sim.hits.at(-1)),
      where = {};
    for (const h of falls) {
      const k = h ? `${h.step === 'boss' ? 'boss' : 'step' + h.step}:${h.cause}` : 'none';
      where[k] = (where[k] ?? 0) + 1;
    }
    console.log(
      `Lv${level} ${hands}: ${rs.filter(r => r.victory).length}/${rs.length} | ` +
        Object.entries(where)
          .sort((a, b) => b[1] - a[1])
          .map(([k, n]) => `${k}×${n}`)
          .join(', '),
    );
  }
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(results, null, 1));
const errs = results.flatMap(r => r.errors);
if (errs.length) {
  console.log('page errors:', errs.join(' | '));
  process.exit(1);
}
