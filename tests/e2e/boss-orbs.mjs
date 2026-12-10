// 원근 보스 탄막 (entities/boss.ts, docs/perspective-world.md 5장): every orb pattern can be dodged, and 약탈왕 고르막's
// 낙석 (S1, docs/boss-signatures.md): its stones are in the path check below.
// The boss fights on in god mode (S1 and S2, at full health and below 45% where the fan is denser) while every orb is
// recorded when it is thrown; orbs fly straight, so where and when each crosses the hero's line is known. Then:
//   - the picture fits: in every row (orbs crossing within 0.15 s of each other) there is a place in the hero's reach
//     (x 24..456) where the hero's whole picture stays clear of every orb's glow;
//   - a path exists: a hero moving at most 510 px/s (the keyboard's speed; dragging is faster) from x 240 can be
//     somewhere no orb touches at every crossing (body + hero's body, systems/plane.ts).
// The hero stands still at x 240 while recording, so aimed bursts aim there. Run by hand (docs/workflow.md 3장).
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { DEFAULT_BUILD, openGame } from '../lib/harness.mjs';

const SPEED = 510,
  X0 = 24,
  X1 = 456;
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox'],
});
/** in the page: fight the boss for `seconds`, recording each new orb's crossing of the hero's line */
const record = ([seconds, enraged]) => {
  const G = window.__g,
    seen = new WeakSet(),
    out = [],
    patterns = new Set();
  for (let i = 0; i < seconds * 60; i++) {
    const boss = G.enemies.find(e => e.boss);
    if (boss) {
      if (enraged && boss.hp > boss.maxHp * 0.4) boss.hp = boss.maxHp * 0.4;
      if (boss.action === 'attack') patterns.add(boss.pattern);
    }
    for (const h of G.hazards)
      if ((h.kind === 'orb' || h.kind === 'boulder') && !seen.has(h)) {
        seen.add(h);
        // (a 낙석 stone waits out its warning, then falls straight)
        const dt = h.warn + (G.player.y - h.y) / h.vy;
        out.push({ x: h.x + (h.vx || 0) * dt, t: i / 60 + dt, kind: h.kind });
      }
    window.__step(1);
  }
  return { orbs: out, patterns: [...patterns] };
};
/** rows of crossings close in time */
function rows(orbs) {
  const sorted = [...orbs].sort((a, b) => a.t - b.t),
    out = [];
  for (const o of sorted) {
    const last = out[out.length - 1];
    if (last && o.t - last[0].t < 0.15) last.push(o);
    else out.push([o]);
  }
  return out;
}
try {
  for (const stage of [0, 1])
    for (const enraged of [false, true]) {
      const g = await openGame(DEFAULT_BUILD, {
        browser,
        seed: 21,
        viewport: { width: 390, height: 844 },
        hash: '&view=ref',
      });
      await g.setOut(stage);
      await g.step(2);
      await g.eval(() => {
        window.__g.god();
        window.__g.state.crystals.placed = 6;
        window.__g.skipFlight();
      });
      // into the boss fight
      for (let k = 0; k < 80 && !(await g.eval(() => window.__g.enemies.some(e => e.boss))); k++) {
        await g.seconds(0.25);
        if ((await g.mode()) === 'choice') await g.pick(0);
      }
      const f = await g.eval(() => window.__g.faces());
      const { orbs, patterns } = await g.eval(record, [45, enraged]);
      const name = `S${stage + 1}${enraged ? ' (below 45%)' : ''}`;
      assert.ok(orbs.length > 30, `${name}: only ${orbs.length} orbs`);
      assert.ok(patterns.includes('fan') && patterns.includes('lanes'), `${name}: patterns ${patterns}`);
      if (stage === 0) assert.ok(patterns.includes('rockfall'), `${name}: no 낙석 (${patterns})`);
      // the picture fits in every row of orbs (a 낙석 line has no room by design: every place is hit once, in turn)
      const clear = f.orb.edge + f.heroOutline;
      for (const row of rows(orbs.filter(o => o.kind === 'orb'))) {
        let fits = false;
        for (let x = X0; x <= X1 && !fits; x += 1) fits = row.every(o => Math.abs(x - o.x) >= clear);
        assert.ok(fits, `${name}: no room for the hero at t ${row[0].t.toFixed(2)}: ${row.map(o => o.x.toFixed(0))}`);
      }
      // a path exists: the places the hero can be, step by step through every crossing
      const touch = o => (o.kind === 'boulder' ? f.boulder.body : f.orb.body) + f.heroBody,
        xs = [];
      for (let x = X0; x <= X1; x += 2) xs.push(x);
      let can = xs.map(x => x === 240),
        t = Math.min(...orbs.map(o => o.t)) - 2;
      for (const row of rows(orbs))
        for (const o of row) {
          const reach = SPEED * Math.max(0, o.t - t);
          t = o.t;
          const from = xs.filter((_, i) => can[i]);
          can = xs.map(x => from.some(y => Math.abs(x - y) <= reach + 1e-6) && Math.abs(x - o.x) >= touch(o));
          assert.ok(can.some(Boolean), `${name}: no way through at t ${o.t.toFixed(2)} (orb at ${o.x.toFixed(0)})`);
        }
      assert.deepEqual(g.errors, [], `${name}: page errors`);
      console.log(
        `PASS ${name}: ${orbs.length} orbs, ${rows(orbs).length} rows (${patterns.join(', ')}), all dodgeable`,
      );
      await g.page.close();
    }
} finally {
  await browser.close();
}
