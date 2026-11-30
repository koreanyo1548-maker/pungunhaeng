// Assert the accepted combat layout against a previous standalone build.
import assert from 'node:assert/strict';
import { launch, openGame } from '../lib/harness.mjs';
const [before, after] = process.argv.slice(2);
if (!before || !after) throw Error('Usage: node tests/equivalence/combat-layout.mjs before.html after.html');
const browser = await launch();
async function snapshot(file, viewport) {
  const g = await openGame(file, { browser, viewport });
  // newer builds pick the stage on the lobby card; older ones from a list after 강호에 나서기
  if (await g.page.$('#stagePrev')) await g.setOut(0);
  else {
    await g.page.locator('#start').click();
    await g.step(2);
    await g.pick(0);
  }
  await g.step(2);
  // the 편대: one screen (two heroes, then 출발) in newer builds, two picks in older ones
  if (await g.page.$('#choice .party-hero')) await g.party(0, 1);
  else {
    await g.pick(0);
    await g.step(2);
    await g.pick(0);
  }
  await g.step(2);
  // builds before the stage redesign open a crossroads here; later ones start in play, so call an 인연 (or open a
  // 공명의 조짐) first; since the 권능 결정체 (2026-11-30) play starts with the 결정체 strip already shown
  if ((await g.mode()) !== 'choice' && (await g.eval(() => !!window.__g.meet))) {
    await g.eval(() => window.__g.meet('yakseon'));
    await g.step(2);
  }
  if ((await g.mode()) === 'choice') await g.act(0);
  await g.seconds(0.2);
  const read = () =>
    g.page.evaluate(() =>
      Object.fromEntries(
        [
          'canvas',
          'hud',
          'score',
          'hearts',
          'stageHud',
          'questHud',
          'skills',
          'bossbar',
          'combo',
          'actives',
          'swap',
          'blast',
          'pause',
        ].map(id => {
          const el = document.getElementById(id),
            r = el.getBoundingClientRect(),
            s = getComputedStyle(el);
          return [
            id,
            {
              rect: [r.x, r.y, r.width, r.height].map(n => Math.round(n * 100) / 100),
              font: s.fontSize,
              position: s.position,
              display: s.display,
            },
          ];
        }),
      ),
    );
  const play = await read();
  await g.eval(() => window.__g.god());
  await g.eval(() => window.__g.skipFlight());
  await g.seconds(4.5);
  const boss = await read();
  assert.deepEqual(g.errors, []);
  await g.page.close();
  return { play, boss };
}
try {
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 480, height: 800 },
    { width: 1280, height: 900 },
  ]) {
    assert.deepEqual(await snapshot(after, viewport), await snapshot(before, viewport));
    console.log(`IDENTICAL combat layout ${viewport.width}x${viewport.height} (flight + boss)`);
  }
} finally {
  await browser.close();
}
