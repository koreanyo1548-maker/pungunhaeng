// 원근 시점 테스트 (1단계, render/perspective.ts): the same seeded run in the top view and the three perspective views
// must play the same (score, kills, health, 엽전, 결정체, what is on the field and where), since only drawing changes.
// Screenshots of each view go to SCREENSHOT_DIR (S1 mid-run, S2 with 죽창). Run by hand (docs/workflow.md 3장).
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
const views = ['top', 'weak', 'medium', 'strong', 'ref'];
const snapshot = () =>
  window.__g && {
    mode: window.__g.mode,
    score: window.__g.state.score,
    kills: window.__g.state.kills,
    coins: window.__g.state.coins,
    hp: window.__g.player.hp,
    crystals: JSON.stringify(window.__g.state.crystals),
    enemies: window.__g.enemies.map(e => `${e.x.toFixed(2)},${e.y.toFixed(2)},${e.hp}`).join(';'),
    hazards: window.__g.hazards.map(h => `${h.kind},${h.x.toFixed(2)},${h.y.toFixed(2)}`).join(';'),
    shots: window.__g.shots.length,
    pickups: window.__g.pickups.length,
  };
try {
  for (const stage of [0, 1]) {
    const results = [];
    for (const view of views) {
      const g = await openGame(DEFAULT_BUILD, {
        browser,
        seed: 21,
        viewport: { width: 390, height: 844 },
        hash: view === 'top' ? '' : `&view=${view}`,
      });
      await g.setOut(stage);
      await g.step(2);
      // the hero keeps going (a fall would end the comparison early); every 권능 choice takes the first card
      await g.eval(() => window.__g.god());
      const marks = [];
      for (let k = 0; k < 6; k++) {
        await g.seconds(5);
        if ((await g.mode()) === 'choice') await g.pick(0);
        marks.push(await g.eval(snapshot));
      }
      await g.page.screenshot({ path: `${out}/S${stage + 1}-${view}.png` });
      assert.deepEqual(g.errors, [], `${view}: page errors`);
      results.push({ view, marks });
      await g.page.close();
    }
    for (const r of results.slice(1))
      assert.deepEqual(r.marks, results[0].marks, `S${stage + 1} ${r.view}: the run differs from the top view`);
    console.log(`PASS S${stage + 1}: top, weak, medium, strong, ref play the same for 30 s (screenshots in ${out})`);
  }
} finally {
  await browser.close();
}
