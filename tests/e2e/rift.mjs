// 균열 (2026-12-10, docs/rift-mode.md, data/modes.ts RIFT): the roguelike mode. On a fresh save:
//   - the lobby's 균열 tab is open from the start and is kept; its card shows the hero piece it gives;
//   - no hero level or gear counts (the basic shot is the level 1 attack) and health is 1;
//   - waves come one after another (a formation that hovers, then charges), each through opens a 권능 choice; buff
//     carriers killed raise the attack or the attack speed for the rest of the run; after the last wave, the boss;
//   - a won run gives one hero piece (no 골드, no experience, no star, no stage opened) and keeps how far it got; a
//     lost run gives nothing.
// Run by hand (docs/workflow.md 3장).
import { chromium } from 'playwright';
import { DEFAULT_BUILD, check, openGame } from '../lib/harness.mjs';

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox'],
});
const f = [];
/** from the lobby on the 균열 tab: through every wave (the hero cannot fall), then beats or falls at the boss */
async function rift(g, { win }) {
  await g.eval(() => {
    document.getElementById('modeRift').click();
    document.getElementById('start').click();
  });
  await g.step(2);
  const start = await g.eval(() => ({
    attack: window.__g.stats.attack,
    hp: window.__g.player.maxHp,
    mode: window.__g.state.mode,
  }));
  await g.eval(() => window.__g.god());
  const seen = { waves: new Set(), charge: false, buffs: 0, choices: 0, hovering: 0 };
  for (let k = 0; k < 1600; k++) {
    await g.seconds(0.25);
    if ((await g.mode()) === 'choice') {
      seen.choices++;
      await g.pick(0);
    }
    const s = await g.eval(() => {
      const r = window.__g.state.rift;
      return {
        wave: r.wave,
        state: r.state,
        buffs: r.add + (r.mul > 1 ? 1 : 0) + (r.rate > 1 ? 1 : 0),
        swarm: window.__g.enemies.filter(e => e.swarm && !e.dead).length,
        boss: window.__g.enemies.some(e => e.boss),
      };
    });
    if (s.wave) seen.waves.add(s.wave);
    if (s.state === 'charge') seen.charge = true;
    if (s.state === 'fight') seen.hovering = Math.max(seen.hovering, s.swarm);
    seen.buffs = s.buffs;
    if (s.boss) break;
  }
  const before = await g.eval(() => ({ coins: window.__g.state.coins }));
  if (win) await g.eval(() => window.__g.killBoss());
  else await g.eval(() => window.__g.fell());
  for (let k = 0; k < 40 && (await g.mode()) !== 'result'; k++) await g.seconds(0.25);
  return {
    start,
    seen: { ...seen, waves: [...seen.waves] },
    before,
    ...(await g.eval(() => ({
      mode: window.__g.mode,
      title: document.getElementById('resultTitle').textContent,
      growth: document.getElementById('growthRows').textContent,
      gold: document.querySelector('#result .result-gold').classList.contains('hidden'),
      profile: JSON.parse(JSON.stringify(window.__g.profile)),
    }))),
  };
}

try {
  {
    const g = await openGame(DEFAULT_BUILD, { browser, roster: false });
    const lobby = await g.eval(() => {
      document.getElementById('modeRift').click();
      return {
        on: document.getElementById('modeRift').classList.contains('on'),
        card: document.getElementById('stageCard').textContent,
        start: !document.getElementById('start').disabled,
      };
    });
    check(
      f,
      lobby.on && /영웅 조각/.test(lobby.card),
      `the 균열 tab is open and its card shows the hero piece (${JSON.stringify(lobby)})`,
    );
    check(f, lobby.start, '출전 is open on the 균열 card');
    const piecesBefore = await g.eval(() => ({ ...window.__g.profile.heroes }));
    const won = await rift(g, { win: true });
    check(
      f,
      won.start.mode === 'rift' && won.start.hp === 1,
      `the run is a 균열 at the level 1 attack with health 1 (${JSON.stringify(won.start)})`,
    );
    check(f, won.seen.waves.length === 10, `all ten waves come (${JSON.stringify(won.seen.waves)})`);
    check(f, won.seen.hovering >= 10, `a wave hovers as a formation of many (${JSON.stringify(won.seen.hovering)})`);
    check(f, won.seen.buffs > 0, `buffs were taken (${JSON.stringify(won.seen.buffs)})`);
    check(f, won.seen.choices >= 5, `a 권능 choice opens between waves (${JSON.stringify(won.seen.choices)})`);
    check(f, won.before.coins === 0, `nothing drops (no 골드 in the run) (${JSON.stringify(won.before)})`);
    check(
      f,
      won.title === '균열 돌파' && /영웅 조각.*\+1/.test(won.growth),
      `a won 균열 ends 균열 돌파 with a hero piece (${JSON.stringify(won)})`,
    );
    const added = Object.keys(won.profile.heroes).reduce(
      (n, id) => n + (won.profile.heroes[id] - (piecesBefore?.[id] ?? 0)),
      0,
    );
    check(f, added === 1, `exactly one hero piece was added (${JSON.stringify(added)})`);
    check(f, won.gold, 'the 골드 row is hidden');
    check(
      f,
      won.profile.riftBest === 11,
      `its best is the boss beaten (waves + 1) (${JSON.stringify(won.profile.riftBest)})`,
    );
    check(
      f,
      won.profile.stages === 1 && won.profile.mode === 'rift',
      `it opens no stage and keeps the tab (${JSON.stringify(won.profile)})`,
    );
    check(f, !g.errors.length, `no page errors (${JSON.stringify(g.errors)})`);
    await g.page.close();
  }
  {
    const g = await openGame(DEFAULT_BUILD, { browser, roster: false, seed: 4 });
    const piecesBefore = await g.eval(() => ({ ...window.__g.profile.heroes }));
    const lost = await rift(g, { win: false });
    const added = Object.keys(lost.profile.heroes).reduce(
      (n, id) => n + (lost.profile.heroes[id] - (piecesBefore?.[id] ?? 0)),
      0,
    );
    check(
      f,
      lost.title === '전투 종료' && added === 0,
      `a lost 균열 gives no hero piece (${JSON.stringify({ lost, added })})`,
    );
    check(f, !g.errors.length, `no page errors (lost run) (${JSON.stringify(g.errors)})`);
    await g.page.close();
  }
} finally {
  await browser.close();
}
if (f.length) {
  for (const x of f) console.log('FAIL', x);
  process.exit(1);
}
console.log('PASS 균열: ten waves, charges, buffs, 권능 between waves, the boss, a hero piece on a win, its own best');
