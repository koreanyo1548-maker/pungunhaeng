// The active roster and powers must keep their art after retiring obsolete startup assets.
// CHROMIUM_EXECUTABLE_PATH may point at a system Chromium in cloud workspaces.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { host: '127.0.0.1', port: 5198 } });
await server.listen();
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } : {}),
  args: ['--no-sandbox'],
});
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
  const errors = [],
    images = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', r => errors.push(r.url()));
  page.on('request', r => {
    if (/\.webp$/.test(r.url())) images.push(r.url());
  });
  await page.goto('http://127.0.0.1:5198/#debug&roster');
  await page.waitForFunction(() => !document.getElementById('start').disabled);
  assert.equal(await page.locator('#loadError').isVisible(), false);
  const loaded = await page.evaluate(async () => {
    const { heroAnimations, heroPictures } = await import('/src/core/assets.ts');
    const { PLAYABLE_HEROES } = await import('/src/data/roster.ts');
    const { G } = await import('/src/core/context.ts');
    const { SKILL_IDS } = await import('/src/data/skills.ts');
    const { drawSkillFrame } = await import('/src/render/skill-animation.ts');
    return {
      heroes: Object.keys(heroAnimations).sort(),
      expected: [...PLAYABLE_HEROES].sort(),
      complete: PLAYABLE_HEROES.every(
        id => heroAnimations[id]?.length === 4 && heroPictures[id]?.startsWith('data:image/png'),
      ),
      powers: [...SKILL_IDS, 'blast'].map(id => [id, drawSkillFrame(id, 2, 240, 400, 100)]),
      bosses: [6, 7, 8].every(id => G.enemyFrames[id]?.length === 3) && G.enemyFrames[9]?.length === 4,
      groundElites: [1, 2, 4, 5].every(id => G.enemyFrames[id]?.length === 2),
      skyElites: G.skyEnemyFrames.length === 3 && G.skyEnemyFrames.every(f => f.length === 4),
    };
  });
  assert.deepEqual(loaded.heroes, loaded.expected);
  assert.ok(loaded.complete && loaded.bosses && loaded.groundElites && loaded.skyElites, JSON.stringify(loaded));
  assert.ok(
    loaded.powers.every(([, shown]) => shown),
    JSON.stringify(loaded.powers),
  );
  for (const id of loaded.expected) {
    await page.evaluate(id => {
      window.__g.profile.formation = [id];
    }, id);
    await page.locator('#start').click();
    // (출전 starts with the lobby's hero at once, 2026-11-30)
    await page.waitForFunction(() => window.__g.mode === 'play');
    await page.evaluate(async () => {
      (await import('/src/render/renderer.ts')).draw();
    });
    await page.evaluate(async () => {
      (await import('/src/app/flow.ts')).home();
    });
  }
  const retired =
    /passers-|hero-run\.webp|cast-[ab]\.webp|skill-(seolyeong|soun|yoran)\.webp|npc-portraits|swap-poses|sky-enemies\.webp|title-art|title-journey|\/images\/world\.webp/;
  assert.deepEqual(
    images.filter(url => retired.test(url)),
    [],
  );
  assert.deepEqual(errors, []);
  console.log('PASS: four playable heroes, all powers, bosses and elite art; no retired image requests');
} finally {
  await browser.close();
  await server.close();
}
