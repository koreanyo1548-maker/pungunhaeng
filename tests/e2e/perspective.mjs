// 원근 시점 (render/perspective.ts, systems/plane.ts, docs/perspective-world.md): the game's default view since
// 2026-12-02. Things are faces judged as they cross the hero's face: body = touch, edge = 스침, only inside a thin slab
// at the hero's line. Checks, against the top view's old boxes:
//   - a bat 30 px across touches, 60 px is a 스침, 150 px is nothing (both views); 100 px is a 스침 in the
//     perspective view only (its wing reaches the hero's picture, 2026-12-03) and nothing in the top view;
//   - 묵영 (스침 범위 +40% or more) widens that: 150 px is a 스침 in the perspective view, 175 px nothing;
//   - a bat 35 px ahead of the hero touches in the top view but not in the perspective view (not at the hero's face);
//   - a 운석 40 px across is a 스침 in the top view and a touch in the perspective view (its face is as drawn);
//   - a 골드 lies on the floor and comes with it in the perspective view; in the top view it pops up and falls;
//   - the perspective view is reproducible (the same seed plays the same twice);
//   - screenshots of both views (S1 mid-run, S2) go to SCREENSHOT_DIR. Run by hand (docs/workflow.md 3장).
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { DEFAULT_BUILD, openGame } from '../lib/harness.mjs';

const out = process.env.SCREENSHOT_DIR || 'test-results/perspective';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox'],
});
const snapshot = () => ({
  score: window.__g.state.score,
  kills: window.__g.state.kills,
  coins: window.__g.state.coins,
  hp: window.__g.player.hp,
  enemies: window.__g.enemies.map(e => `${e.x.toFixed(2)},${e.y.toFixed(2)},${e.hp}`).join(';'),
  hazards: window.__g.hazards.map(h => `${h.kind},${h.x.toFixed(2)},${h.y.toFixed(2)}`).join(';'),
});
/** one tier-1 bat (drawn 121 px) at `dx` across and `dy` ahead of the hero for one step: [스침 counted, touched] */
const beside = ([dx, dy]) => {
  const G = window.__g,
    st = G.state;
  G.enemies.length = 0;
  G.hazards.length = 0;
  G.player.x = G.player.target = 240;
  G.player.fire = 99;
  const e = { x: 240 + dx, baseX: 240 + dx, y: G.player.y + dy, hp: 1e6, maxHp: 1e6, type: 1, rank: 0, tier: 1 };
  Object.assign(e, { size: 101, face: 121, r: 28, phase: 0, hit: 0, dead: false, row: -1 });
  G.enemies.push(e);
  const before = st.grazes;
  window.__step(1);
  G.player.fire = 0;
  return [st.grazes - before, e.dead];
};
/** a 운석 at `dx` across, just ahead of the hero, for one step: [스침 counted, touched] */
const meteorBeside = dx => {
  const G = window.__g,
    st = G.state;
  G.enemies.length = 0;
  G.hazards.length = 0;
  G.player.x = G.player.target = 240;
  const h = { kind: 'meteor', x: 240 + dx, y: G.player.y - 4, warn: 0, r: 23, vy: 620 };
  G.hazards.push(h);
  const before = st.grazes;
  window.__step(1);
  return [st.grazes - before, !!h.dead];
};
try {
  const results = {};
  for (const view of ['top', 'ref']) {
    const g = await openGame(DEFAULT_BUILD, {
      browser,
      seed: 21,
      viewport: { width: 390, height: 844 },
      hash: `&view=${view}`,
    });
    await g.setOut(0);
    await g.step(2);
    await g.eval(() => window.__g.god());
    results[view] = {
      at30: await g.eval(beside, [30, -4]),
      at60: await g.eval(beside, [60, -4]),
      at100: await g.eval(beside, [100, -4]),
      at150: await g.eval(beside, [150, -4]),
      ahead: await g.eval(beside, [0, -35]),
      meteor40: await g.eval(meteorBeside, 40),
    };
    if (view === 'ref') {
      const hero = await g.eval(() => window.__g.state.hero);
      await g.eval(() => (window.__g.state.hero = 'mukyoung'));
      results.mukyoung = { at150: await g.eval(beside, [150, -4]), at175: await g.eval(beside, [175, -4]) };
      await g.eval(h => (window.__g.state.hero = h), hero);
      // 골드 is taken anywhere inside the hero's whole picture (2026-12-09: 130 across, 86 up and 94 down the field
      // from the hero's line), not only as it crosses the hero's line: [dx, dy] from the hero → taken this frame
      results.reach = await g.eval(() => {
        const G = window.__g,
          out = {};
        for (const [dx, dy] of [
          [0, -80],
          [0, 90],
          [60, -40],
          [0, -110],
          [75, 0],
        ]) {
          G.enemies.length = 0;
          G.pickups.length = 0;
          G.player.target = G.player.x;
          const coins = G.state.coins;
          G.pickups.push({
            kind: 'coin',
            x: G.player.x + dx,
            y: G.player.y + dy,
            r: 12,
            life: 10,
            phase: 0,
            vx: 0,
            vy: 0,
            hang: 0,
          });
          window.__step(1);
          out[`${dx},${dy}`] = G.state.coins > coins;
        }
        G.pickups.length = 0;
        return out;
      });
    }
    // a 골드 dropped mid-field: in the perspective view it lies on the floor and comes with it (A); in the top view it
    // pops up and falls as before
    results[view].coin = await g.eval(() => {
      const G = window.__g;
      G.enemies.length = 0;
      G.pickups.length = 0;
      G.player.x = G.player.target = 60;
      G.addPickup?.('coin', 400, 300);
      if (!G.pickups.length)
        G.pickups.push({ kind: 'coin', x: 400, y: 300, r: 12, life: 10, phase: 0, vx: 0, vy: -600, hang: 0 });
      const p = G.pickups[0],
        y0 = p.y,
        s0 = G.scroll;
      window.__step(20);
      return Math.abs(p.y - y0 - (G.scroll - s0)) < 0.5 ? 'with the floor' : 'falls';
    });
    await g.page.close();
  }
  assert.deepEqual(
    results.top,
    {
      at30: [0, true],
      at60: [1, false],
      at100: [0, false],
      at150: [0, false],
      ahead: [0, true],
      meteor40: [1, false],
      coin: 'falls',
    },
    `top view: ${JSON.stringify(results.top)}`,
  );
  assert.deepEqual(
    results.ref,
    {
      at30: [0, true],
      at60: [1, false],
      at100: [1, false],
      at150: [0, false],
      ahead: [0, false],
      meteor40: [0, true],
      coin: 'with the floor',
    },
    `perspective: ${JSON.stringify(results.ref)}`,
  );
  assert.deepEqual(
    results.reach,
    { '0,-80': true, '0,90': true, '60,-40': true, '0,-110': false, '75,0': false },
    `perspective, 골드 taken inside the hero's whole picture: ${JSON.stringify(results.reach)}`,
  );
  assert.deepEqual(
    results.mukyoung,
    { at150: [1, false], at175: [0, false] },
    `perspective, 묵영's 스침 범위: ${JSON.stringify(results.mukyoung)}`,
  );
  console.log(
    `PASS faces at the hero's face slab, 골드 on the floor: top ${JSON.stringify(results.top)}, perspective ${JSON.stringify(results.ref)}`,
  );

  for (const stage of [0, 1]) {
    const runs = [];
    for (const view of ['ref', 'ref', 'top']) {
      const g = await openGame(DEFAULT_BUILD, {
        browser,
        seed: 21,
        viewport: { width: 390, height: 844 },
        hash: `&view=${view}`,
      });
      await g.setOut(stage);
      await g.step(2);
      await g.eval(() => window.__g.god());
      const marks = [];
      for (let k = 0; k < 6; k++) {
        await g.seconds(5);
        if ((await g.mode()) === 'choice') await g.pick(0);
        marks.push(await g.eval(snapshot));
      }
      if (runs.length !== 1) await g.page.screenshot({ path: `${out}/S${stage + 1}-${view}.png` });
      assert.deepEqual(g.errors, [], `${view}: page errors`);
      runs.push(marks);
      await g.page.close();
    }
    assert.deepEqual(runs[1], runs[0], `S${stage + 1}: the perspective view is not reproducible`);
    console.log(`PASS S${stage + 1}: the perspective view plays the same twice (screenshots in ${out})`);
  }
} finally {
  await browser.close();
}
