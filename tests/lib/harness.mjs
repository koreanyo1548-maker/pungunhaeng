// Shared Playwright harness for e2e and balance tests.
// The page runs on a synthetic clock: requestAnimationFrame and performance.now only advance when the test calls
// step(), so runs are deterministic (with the seeded RNG, #seed=<n>) and much faster than real time.
import { chromium } from 'playwright';
import path from 'path';

export const DEFAULT_BUILD = 'dist-single/index.html';

const clockScript = (frameMs, mathSeed) => `(() => {
  let s = ${mathSeed} | 0;
  Math.random = function () { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let now = 0, q = [];
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  performance.now = () => now;
  window.__step = n => { for (let i = 0; i < n; i++) { now += ${frameMs}; const c = q; q = []; for (const f of c) f(now); } };
})();`;

export async function launch() {
  return chromium.launch();
}

/**
 * Opens a build in debug mode with a forced seed and waits for assets to load.
 * Returns helpers bound to that page. Pass an existing browser to share it between runs.
 * Every hero is owned unless roster is false (the default profile starts with two). `hash` adds to the address.
 */
export async function openGame(
  file = DEFAULT_BUILD,
  { seed = 1, frameMs = 1000 / 60, browser, viewport, roster = true, hash = '' } = {},
) {
  const page = await browser.newPage({ viewport: viewport || { width: 480, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  await page.addInitScript(clockScript(frameMs, seed));
  // `hash`: more of the address's hash, e.g. '&view=ref'. Without a view the tests play the top view (2026-12-02: the
  // perspective view is the game's default and its hits follow its larger drawing, core/view.ts; the rule checks
  // here are written for the top view's sizes, tests/e2e/perspective.mjs checks the perspective view's)
  const view = /view=/.test(hash) ? '' : '&view=top';
  await page.goto('file://' + path.resolve(file) + '#debug&seed=' + seed + (roster ? '&roster' : '') + view + hash);
  await page.waitForFunction(() => !document.getElementById('start').disabled, null, { timeout: 120000, polling: 200 });

  const step = n => page.evaluate(n => window.__step(n), n);
  const g = {
    page,
    errors,
    step,
    /** advance game time by s seconds */
    seconds: s => step(Math.round((s * 1000) / frameMs)),
    eval: (fn, arg) => page.evaluate(fn, arg),
    mode: () => page.evaluate(() => window.__g.mode),
    state: fn => page.evaluate(fn),
    choiceTitle: () => page.$eval('#choiceTitle', e => e.textContent),
    cards: () =>
      page.$$eval('#choice button.card', els =>
        els.map(e => ({
          title: e.querySelector('h3')?.textContent ?? '',
          tag: e.querySelector('.tag')?.textContent ?? '',
          disabled: e.disabled,
        })),
      ),
    /** click the i-th choice card (negative counts from the end) */
    pick: i =>
      page.evaluate(i => {
        const c = [...document.querySelectorAll('#choice button.card')];
        const el = c.at(i);
        if (!el) throw new Error('no card ' + i + ' of ' + c.length);
        const confirm = document.getElementById('formationConfirm');
        el.click();
        confirm?.click();
      }, i),
    /** the lobby's stage cards: { n, locked } of the card shown and how many the arrows reach */
    lobby: () =>
      page.evaluate(() => ({
        text: document.getElementById('stageCard').textContent,
        locked: document.getElementById('stageCard').classList.contains('locked'),
        dots: document.querySelectorAll('#stageDots i').length,
        on: [...document.querySelectorAll('#stageDots i')].findIndex(i => i.classList.contains('on')) + 1,
        start: !document.getElementById('start').disabled,
      })),
    /** turn the lobby's stage card to stage index i (0 = S1) and press 강호에 나서기 */
    setOut: i =>
      page.evaluate(i => {
        while (!document.getElementById('stagePrev').disabled) document.getElementById('stagePrev').click();
        for (let k = 0; k < i; k++) document.getElementById('stageNext').click();
        document.getElementById('start').click();
      }, i),
    /** the lobby's hero (2026-11-30: chosen in the lobby, 출전 starts at once): the a-th hero owned, in play order */
    hero: a =>
      page.evaluate(a => {
        window.__g.profile.formation = [];
        for (let k = 0; k < a; k++) document.getElementById('heroNext').click();
      }, a),
    /** Older builds only: the hero screen after 강호에 나서기 (pick the hero at grid index a, then 출발), or the 편대
     *  screen with two slots (clear the party, pick a and b, then 출발). Newer builds have no such screen: nothing. */
    party: (a = 0, b = 1) =>
      page.evaluate(
        ([a, b]) => {
          const h = [...document.querySelectorAll('#choice .party-hero')];
          if (!h.length) return;
          if (document.querySelector('#choice .party-slot')) {
            for (const el of [...document.querySelectorAll('#choice .party-hero.sel')].reverse()) el.click();
            h[a].click();
            h[b].click();
          } else h[a].click();
          document.getElementById('formationConfirm').click();
        },
        [a, b],
      ),
    /** click the enabled card with this title; returns false if it is missing or disabled */
    pickTitled: title =>
      page.evaluate(title => {
        const el = [...document.querySelectorAll('#choice button.card')].find(
          e => e.querySelector('h3')?.textContent === title,
        );
        if (!el || el.disabled) return false;
        el.click();
        return true;
      }, title),
    /** take the 공명의 조짐 (older builds: the 만남's 의뢰): a tap on its card. Older builds: the i-th action button */
    act: i =>
      page.evaluate(i => {
        const card = document.querySelector('#choice.encounter-screen .card');
        if (card && !document.querySelector('#choice .act')) {
          card.click();
          return;
        }
        const el = document.querySelectorAll('#choice .act')[i];
        if (!el) throw new Error('no act ' + i);
        const confirm = document.getElementById('formationConfirm');
        el.click();
        confirm?.click();
      }, i),
    key: k => page.keyboard.press(k),
  };
  return g;
}

export function check(failures, cond, msg) {
  if (!cond) failures.push(msg);
  return cond;
}
