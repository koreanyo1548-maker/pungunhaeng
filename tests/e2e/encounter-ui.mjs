// Visual/interaction regression for the in-run choice screen, now the 권능 choice (2026-11-30: the 공명의 조짐 card
// was removed with the 권능 결정체): three cards, each with its picture, a tap picks; no balance simulation.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const root = fileURLToPath(new URL('../../', import.meta.url));
const output = process.env.SCREENSHOT_DIR || root + 'test-results/encounter';
await mkdir(output, { recursive: true });
const server = await createServer({ root, server: { host: '127.0.0.1', port: 5214, strictPort: true } });
await server.listen();
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox'],
});
try {
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 1280, height: 900 },
  ]) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      let now = 0,
        q = [];
      window.requestAnimationFrame = cb => {
        q.push(cb);
        return q.length;
      };
      performance.now = () => now;
      window.__step = n => {
        for (let i = 0; i < n; i++) {
          now += 1000 / 60;
          const callbacks = q;
          q = [];
          for (const f of callbacks) f(now);
        }
      };
    });
    await page.goto('http://127.0.0.1:5214/#debug&seed=42');
    await page.waitForFunction(() => !document.getElementById('start').disabled, null, { timeout: 120000 });
    await page.click('#start');
    await page.evaluate(() => {
      document.querySelectorAll('.party-hero')[0].click();
      document.getElementById('formationConfirm').click();
      window.__step(180);
    });
    for (let k = 0; k < 5; k++) {
      const opened = await page.evaluate(async () => {
        const { gainCrystal } = await import('/src/systems/crystal.ts');
        const { G } = await import('/src/core/context.ts');
        gainCrystal(G.player);
        // the crystal flies to the hero first (0.5 s), then the choice opens
        window.__step(40);
        return {
          title: document.getElementById('choiceTitle').textContent,
          held: G.state.skills.length,
        };
      });
      assert.equal(opened.title, '권능', `choice ${k + 1}: the 권능 choice`);
      const cards = page.locator('#choice button.card');
      assert.equal(await cards.count(), 3, `choice ${k + 1}: three 권능`);
      for (let i = 0; i < 3; i++)
        assert.ok(
          await cards
            .nth(i)
            .locator('img')
            .evaluate(img => img.complete && img.naturalWidth > 0),
          `choice ${k + 1}: picture ${i + 1} loaded`,
        );
      const geometry = await page.locator('#choice .panel').evaluate(el => ({
        overflow: el.scrollWidth > el.clientWidth,
        cards: [...el.querySelectorAll('button.card')].map(b => {
          const r = b.getBoundingClientRect();
          return { h: r.height, b: r.bottom };
        }),
        bottom: el.getBoundingClientRect().bottom,
      }));
      assert.equal(geometry.overflow, false);
      assert.ok(
        geometry.cards.every(r => r.h >= 44 && r.b <= geometry.bottom + 1),
        `choice ${k + 1}: cards visible ${JSON.stringify(geometry)}`,
      );
      if (k === 0) await page.screenshot({ path: `${output}/power-${viewport.width}.png` });
      await cards.nth(k % 3).click();
      const after = await page.evaluate(async () => {
        const { G } = await import('/src/core/context.ts');
        return { mode: G.mode, levels: G.state.skills.reduce((a, s) => a + s.level, 0) };
      });
      assert.equal(after.mode, 'play');
      assert.equal(after.levels, k + 1, `choice ${k + 1}: one level more`);
    }
    // The encounter skin must not leak into the hero screen / other choices.
    await page.evaluate(async () => {
      (await import('/src/systems/flow.ts')).start();
    });
    assert.equal(await page.locator('#choice.encounter-screen').count(), 0);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`PASS ${viewport.width}: five 권능 choices, pictures, a tap picks, geometry`);
  }
} finally {
  await browser.close();
  await server.close();
}
