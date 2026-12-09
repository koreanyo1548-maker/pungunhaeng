// 요격전 (2026-12-09, docs/raid-mode.md, data/modes.ts): the 돌파석 mode. On a fresh save:
//   - the lobby's 요격전 tab is open from the start and is kept; its card shows the 돌파석 its boss gives;
//   - the run plays stage 1's numbers; its rows fly as formations (each bat has a flight), some bats fire shots (orbs)
//     at the hero;
//   - a won run gives 하급 돌파석 ×3 and 상급 ×1, 골드 and experience, opens no stage and earns no star, and keeps its
//     own best score; a lost run gives no 돌파석.
// Run by hand (docs/workflow.md 3장).
import { chromium } from 'playwright';
import { DEFAULT_BUILD, check, openGame } from '../lib/harness.mjs';

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox'],
});
const f = [];
/** from the lobby on the 요격전 tab: flies a while (watching the waves and the shots), then beats or falls */
async function raid(g, { win }) {
  await g.eval(() => {
    document.getElementById('modeRaid').click();
    document.getElementById('start').click();
  });
  await g.step(2);
  await g.eval(() => window.__g.god());
  const seen = { fly: 0, rows: 0, orbs: 0, kinds: new Set() };
  for (let k = 0; k < 60; k++) {
    await g.seconds(0.25);
    if ((await g.mode()) === 'choice') await g.pick(0);
    const s = await g.eval(() => ({
      fly: window.__g.enemies.filter(e => e.fly).map(e => e.fly.kind),
      rows: window.__g.enemies.filter(e => !e.boss && !e.elite && !e.fly && e.row !== undefined).length,
      orbs: window.__g.hazards.filter(h => h.kind === 'orb').length,
    }));
    seen.fly += s.fly.length;
    seen.rows += s.rows;
    seen.orbs += s.orbs;
    for (const kind of s.fly) seen.kinds.add(kind);
  }
  const at = await g.eval(() => ({ stage: window.__g.state.stage, mode: window.__g.state.mode }));
  await g.eval(() => {
    window.__g.state.crystals.placed = 6;
    window.__g.skipFlight();
  });
  if (win)
    for (let k = 0; k < 80 && !(await g.eval(() => window.__g.enemies.some(e => e.boss))); k++) {
      await g.seconds(0.25);
      if ((await g.mode()) === 'choice') await g.pick(0);
    }
  await g.eval(() => (window.__g.state.score = 5000));
  if (win) await g.eval(() => window.__g.killBoss());
  else await g.eval(() => window.__g.fell());
  for (let k = 0; k < 40 && (await g.mode()) !== 'result'; k++) await g.seconds(0.25);
  return {
    seen: { ...seen, kinds: [...seen.kinds] },
    at,
    ...(await g.eval(() => ({
      mode: window.__g.mode,
      score: window.__g.state.score,
      title: document.getElementById('resultTitle').textContent,
      growth: document.getElementById('growthRows').textContent,
      stars: document.getElementById('resultStars').textContent,
      p: JSON.parse(JSON.stringify(window.__g.profile)),
    }))),
  };
}
try {
  const g = await openGame(DEFAULT_BUILD, { browser, seed: 23, roster: false });
  const lobby = await g.eval(() => {
    document.getElementById('modeRaid').click();
    return {
      card: document.getElementById('stageCard').textContent,
      start: !document.getElementById('start').disabled,
      tab: document.getElementById('modeRaid').getAttribute('aria-selected'),
      mode: window.__g.profile.mode,
    };
  });
  check(
    f,
    lobby.start &&
      lobby.tab === 'true' &&
      lobby.mode === 'raid' &&
      /하급 돌파석 ×3/.test(lobby.card) &&
      /상급 돌파석 ×1/.test(lobby.card),
    `the 요격전 tab is open on a new save and shows its 돌파석 (${JSON.stringify(lobby)})`,
  );

  const a = await raid(g, { win: true });
  check(f, a.at.mode === 'raid' && a.at.stage === 1, `요격전 plays stage 1 (${JSON.stringify(a.at)})`);
  check(f, a.seen.fly > 0 && a.seen.rows === 0, `its rows fly as formations (${JSON.stringify(a.seen)})`);
  check(f, a.seen.kinds.length >= 2, `more than one formation in 15 s (${a.seen.kinds})`);
  check(f, a.seen.orbs > 0, `bats fire shots at the hero (${a.seen.orbs} orb-frames)`);
  check(f, a.mode === 'result' && a.title === '요격 성공', `a won 요격전 ends in its result (${a.mode}, ${a.title})`);
  check(f, a.p.stones.low === 3 && a.p.stones.high === 1, `won: 하급 ×3, 상급 ×1 (${JSON.stringify(a.p.stones)})`);
  check(f, a.p.coins > 0 && (a.p.levels.pungun > 1 || a.p.exp.pungun > 0), `won: 골드 and experience (${a.p.coins})`);
  check(
    f,
    a.p.stages === 1 && a.p.stageStars[0] === 0,
    `won: no stage opened, no star (${a.p.stages}, ${a.p.stageStars[0]})`,
  );
  check(f, a.p.raidBest === a.score && a.p.best === 0, `its own best (${a.p.raidBest}, ${a.p.best})`);
  check(
    f,
    /하급돌파석\+3/.test(a.growth.replace(/\s/g, '')) && /경험치/.test(a.growth) && !/별/.test(a.growth),
    `the result's rows (${a.growth})`,
  );
  check(f, a.stars === '', `no stars on the result (${a.stars})`);

  await g.eval(() => document.getElementById('retry').click());
  const kept = await g.eval(() => document.getElementById('modeRaid').classList.contains('on'));
  check(f, kept, 'the lobby keeps the 요격전 tab');
  const b = await raid(g, { win: false });
  check(f, b.p.stones.low === 3 && b.p.stones.high === 1, `lost: no 돌파석 (${JSON.stringify(b.p.stones)})`);
  check(f, /돌파석/.test(b.growth), `lost: the result says how 돌파석 come (${b.growth})`);
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
} finally {
  await browser.close();
}
if (f.length) {
  for (const x of f) console.log('FAIL', x);
  process.exit(1);
}
console.log('PASS 요격전: formations, shots, S1, 돌파석 on a win, its own best, the lobby tab');
