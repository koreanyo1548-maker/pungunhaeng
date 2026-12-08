// 영웅 성장 (2026-12-08, docs/hero-growth.md): what a stage run gives the hero besides 골드. On a fresh save:
//   - a won S1 run: experience = 1,000 × score ÷ 기준 점수 (S1 × 1.0) for the run's hero, levels from it (400, 500 …),
//     3 하급 돌파석 the first time, the stars 클리어 · 보스전 무피격 · 기준 점수, and at 3 stars a hero piece;
//   - a second won S1 run with a hit in the boss fight: 1 돌파석, no 무피격 star (stars are kept once earned);
//   - a lost run: experience still, no 돌파석, no new star;
//   - the result screen shows it, the lobby's stage card shows the stars.
// Run by hand (docs/workflow.md 3장).
import { chromium } from 'playwright';
import { DEFAULT_BUILD, check, openGame } from '../lib/harness.mjs';

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox'],
});
const f = [];
/** experience for levels from Lv 1: [level, experience left] */
function levelsFrom(exp) {
  let level = 1;
  while (exp >= 300 + 100 * level) exp -= 300 + 100 * level++;
  return [level, exp];
}
/** sets out on S1, flies to the boss, sets the score, hurts the hero in the boss fight if asked, beats or falls */
async function run(g, { score, win, hurt = false }) {
  await g.setOut(0);
  await g.step(2);
  await g.eval(() => {
    window.__g.god();
    window.__g.state.crystals.placed = 6;
    window.__g.skipFlight();
  });
  if (win || hurt)
    for (let k = 0; k < 80 && !(await g.eval(() => window.__g.enemies.some(e => e.boss))); k++) {
      await g.seconds(0.25);
      if ((await g.mode()) === 'choice') await g.pick(0);
    }
  if (hurt) await g.eval(() => window.__g.hurt());
  await g.eval(s => (window.__g.state.score = s), score);
  if (win) await g.eval(() => window.__g.killBoss());
  else await g.eval(() => window.__g.fell());
  for (let k = 0; k < 40 && (await g.mode()) !== 'result'; k++) await g.seconds(0.25);
  return g.eval(() => ({
    mode: window.__g.mode,
    score: window.__g.state.score,
    hits: window.__g.state.stats?.bossHits ?? 0,
    growth: document.getElementById('growthRows').textContent,
    p: JSON.parse(JSON.stringify(window.__g.profile)),
  }));
}
try {
  const g = await openGame(DEFAULT_BUILD, { browser, seed: 41, roster: false });
  const ref = await g.eval(() => window.__g.referenceScore(1));

  // 1. a won run, scoring 1.5 × the 기준 점수 (set before the boss falls; the boss and the clear add to it)
  const a = await run(g, { score: ref * 1.5, win: true });
  const expA = Math.round((1000 * a.score) / ref),
    [levelA, leftA] = levelsFrom(expA);
  check(f, a.mode === 'result', `run 1 ends in the result (${a.mode})`);
  check(
    f,
    a.p.levels.pungun === levelA && a.p.exp.pungun === leftA,
    `run 1: ${expA} experience → Lv ${levelA} + ${leftA} (${a.p.levels.pungun} + ${a.p.exp.pungun})`,
  );
  check(
    f,
    a.p.stones.low === 3 && a.p.stones.high === 0,
    `run 1: 3 하급 돌파석, first clear (${JSON.stringify(a.p.stones)})`,
  );
  check(f, a.p.stageStars[0] === 7, `run 1: all three stars on S1 (${a.p.stageStars[0]})`);
  const pieces = Object.values(a.p.heroes).reduce((n, v) => n + v, 0);
  check(f, a.p.starRewards === 1 && pieces === 2, `run 1: 3 stars → a hero piece (${a.p.starRewards}, ${pieces})`);
  check(
    f,
    /경험치\+/.test(a.growth.replace(/\s/g, '')) &&
      /하급 돌파석\+3/.test(a.growth) &&
      /★★★/.test(a.growth) &&
      /별 보상/.test(a.growth),
    `run 1: the result's 성장 rows (${a.growth})`,
  );
  await g.eval(() => document.getElementById('retry').click());
  const card = await g.eval(() => document.getElementById('stageCard').textContent);
  // (the lobby opens on the stage just opened, S2: none of its stars yet, 3 of 18 over all; S1's card has its three)
  const s1 = await g.eval(() => {
    document.getElementById('stagePrev').click();
    return document.getElementById('stageCard').textContent;
  });
  check(
    f,
    /S2/.test(card) && /☆☆☆/.test(card) && /3 \/ 18/.test(card) && /★★★/.test(s1),
    `the lobby's stage cards show the stars (${card} | ${s1})`,
  );

  // 2. a second won run, hurt in the boss fight, below the 기준 점수: one stone, stars kept
  const b = await run(g, { score: 0, win: true, hurt: true });
  check(f, b.p.stones.low === 4, `run 2: one more 돌파석 (${b.p.stones.low})`);
  check(f, a.hits === 0 && b.hits === 1, `the boss fight's hits are counted for 무피격 (${a.hits}, ${b.hits})`);
  check(
    f,
    b.p.stageStars[0] === 7 && /S1별★★★/.test(b.growth.replace(/\s/g, '')) && !/새로/.test(b.growth),
    `run 2: no new star, the old kept (${b.growth})`,
  );
  check(f, b.p.exp.pungun + b.p.levels.pungun > a.p.exp.pungun + a.p.levels.pungun - 1, 'run 2: experience again');
  await g.eval(() => document.getElementById('retry').click());

  // 3. a lost run: experience, no stone
  const before = b.p;
  const c = await run(g, { score: ref * 0.5, win: false });
  check(f, c.p.stones.low === before.stones.low, `run 3 (lost): no 돌파석 (${c.p.stones.low})`);
  const expC = Math.round((1000 * c.score) / ref);
  check(
    f,
    expC > 0 && /경험치/.test(c.growth) && !/돌파석/.test(c.growth),
    `run 3 (lost): ${expC} experience, shown (${c.growth})`,
  );
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
} finally {
  await browser.close();
}
if (f.length) {
  for (const x of f) console.log('FAIL', x);
  process.exit(1);
}
console.log('PASS hero growth: experience from 점수, 돌파석 from bosses, stage stars and their reward');
