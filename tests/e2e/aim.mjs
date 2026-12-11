// 조준전 (2026-12-11, docs/aim-mode.md, data/modes.ts AIM, systems/aim.ts): the mode in depth. On a fresh save:
//   - the lobby's 조준전 tab is open from the start and is kept; its card shows the 돌파석 its boss gives;
//   - the run plays stage 1's numbers on its own lists: the hero stands still, a drag moves the aim point, the basic
//     shots fly from the hero's muzzle to what is under it (and kill it), formations come in waves, shooters fire shots
//     that take from the hero's health gauge, one basic shot breaks an enemy shot;
//   - 조준 보조 is on by default, pulls the aim point onto an enemy, and its button turns it off (kept in the save);
//   - the 필살기 works on its field (멸절 clears it);
//   - a won run gives 요격전's 돌파석, 골드 and experience, opens no stage, keeps its own best; a lost run (the gauge
//     empty) gives no 돌파석.
// Run by hand (docs/workflow.md 3장).
import { chromium } from 'playwright';
import { DEFAULT_BUILD, check, openGame } from '../lib/harness.mjs';

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox'],
});
const f = [];
const A = () => {
  const a = window.__g.state.aim;
  return {
    mode: window.__g.mode,
    phase: window.__g.state.phase,
    wave: a.wave,
    kinds: [...new Set(a.foes.map(e => e.kind))],
    foes: a.foes.length,
    orbs: a.orbs.length,
    shots: a.shots.length,
    hp: a.hp,
    rx: a.rx,
    ry: a.ry,
    kills: window.__g.state.kills,
    boss: a.boss ? { hp: a.boss.hp, action: a.boss.action } : null,
  };
};
const result = g =>
  g.eval(() => ({
    mode: window.__g.mode,
    score: window.__g.state.score,
    title: document.getElementById('resultTitle').textContent,
    growth: document.getElementById('growthRows').textContent,
    p: JSON.parse(JSON.stringify(window.__g.profile)),
  }));
/** from the waves straight to the boss: the waves sent and the field cleared */
async function toBoss(g) {
  await g.eval(() => {
    const a = window.__g.state.aim;
    a.wave = 10;
    for (const e of a.foes) e.dead = true;
  });
  for (let k = 0; k < 40 && !(await g.eval(() => window.__g.state.aim.boss)); k++) await g.seconds(0.25);
}

try {
  const g = await openGame(DEFAULT_BUILD, { browser, seed: 31, roster: false, hash: '&view=ref' });
  const lobby = await g.eval(() => {
    document.getElementById('modeAim').click();
    return {
      card: document.getElementById('stageCard').textContent,
      start: !document.getElementById('start').disabled,
      tab: document.getElementById('modeAim').getAttribute('aria-selected'),
      mode: window.__g.profile.mode,
    };
  });
  check(
    f,
    lobby.start && lobby.tab === 'true' && lobby.mode === 'aim' && /×3/.test(lobby.card) && /조준전/.test(lobby.card),
    `the 조준전 tab is open on a new save and shows its 돌파석 (${JSON.stringify(lobby)})`,
  );

  // ── a run: the waves, the aim, the shots
  await g.eval(() => document.getElementById('start').click());
  await g.seconds(0.5);
  const start = await g.eval(() => ({
    mode: window.__g.state.mode,
    stage: window.__g.state.stage,
    aim: !!window.__g.state.aim,
    assist: !document.getElementById('aimAssist').classList.contains('hidden'),
    on: document.getElementById('aimAssist').getAttribute('aria-pressed'),
    hx: window.__g.player.x,
  }));
  check(
    f,
    start.mode === 'aim' && start.stage === 1 && start.aim && start.assist && start.on === 'true',
    `조준전 plays stage 1 with its 조준 보조 on (${JSON.stringify(start)})`,
  );
  // a drag moves the aim point (from where it is, by the drag)
  const box = await g.page.$eval('#canvas', c => {
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  const before = await g.eval(A);
  await g.eval(() => (window.__g.profile.aimAssist = false));
  await g.page.mouse.move(box.x + box.w * 0.5, box.y + box.h * 0.85);
  await g.page.mouse.down();
  await g.page.mouse.move(box.x + box.w * 0.5 - 60, box.y + box.h * 0.85 - 80, { steps: 4 });
  await g.seconds(0.05);
  const dragged = await g.eval(A);
  await g.page.mouse.up();
  await g.eval(() => (window.__g.profile.aimAssist = true));
  check(
    f,
    dragged.rx < before.rx - 40 && dragged.ry < before.ry - 50,
    `a drag moves the aim point (${before.rx},${before.ry} → ${dragged.rx},${dragged.ry})`,
  );
  const seen = { kinds: new Set(), orbs: 0, shots: 0, lowest: 1000, locked: 0 };
  for (let k = 0; k < 80; k++) {
    await g.seconds(0.25);
    const s = await g.eval(A);
    for (const kind of s.kinds) seen.kinds.add(kind);
    seen.orbs += s.orbs;
    seen.shots += s.shots;
    seen.lowest = Math.min(seen.lowest, s.hp);
    if (await g.eval(() => !!window.__g.state.aim.lock)) seen.locked++;
    if (s.hp < 300) await g.eval(() => (window.__g.state.aim.hp = 1000));
  }
  const mid = await g.eval(A);
  check(f, seen.shots > 0 && mid.kills >= 10, `the shots fly and kill (${mid.kills} kills in 20 s)`);
  check(
    f,
    seen.kinds.size >= 2 && mid.wave >= 3,
    `waves in more than one formation (${[...seen.kinds]}, wave ${mid.wave})`,
  );
  check(f, seen.orbs > 0, `shooters fire at the hero (${seen.orbs} orb-steps)`);
  check(f, seen.locked > 10, `조준 보조 holds the aim point on an enemy (${seen.locked} of 80)`);
  check(f, Math.abs((await g.eval(() => window.__g.player.x)) - start.hx) < 1e-6, 'the hero does not move');

  // an enemy shot that reaches the hero takes from its gauge (the aim kept away from it)
  const hurt = await g.eval(() => {
    const a = window.__g.state.aim;
    window.__g.profile.aimAssist = false;
    window.__g.player.inv = 0;
    a.rx = 30;
    a.ry = 80;
    a.orbs.push({ x: 0, h: 0.3, z: 3, vx: 0, vh: 0, vz: -10, r: 0.2, damage: 60, color: '#fff' });
    return a.hp;
  });
  await g.seconds(0.3);
  const after = await g.eval(() => window.__g.state.aim.hp);
  await g.eval(() => (window.__g.profile.aimAssist = true));
  check(f, after === hurt - 60, `an enemy shot reaching the hero takes from its gauge (${hurt} → ${after})`);

  // an enemy shot is broken by one basic shot aimed at it
  const broke = await g.eval(() => {
    const a = window.__g.state.aim;
    a.foes = [];
    a.orbs = [{ x: 0, h: 4, z: 14, vx: 0, vh: 0, vz: -0.5, r: 0.2, damage: 60, color: '#fff' }];
    const s = 420 / 14;
    a.rx = 240;
    a.ry = 380 - (4 - 1.2) * s;
    a.waveIn = 99;
    return a.orbs.length;
  });
  await g.seconds(0.6);
  const left = await g.eval(() => window.__g.state.aim.orbs.length);
  check(f, broke === 1 && left === 0, `a basic shot breaks an enemy shot (${broke} → ${left})`);

  // the 조준 보조 button turns it off and the save keeps it
  await g.eval(() => document.getElementById('aimAssist').click());
  const off = await g.eval(() => ({
    p: window.__g.profile.aimAssist,
    pressed: document.getElementById('aimAssist').getAttribute('aria-pressed'),
  }));
  check(f, off.p === false && off.pressed === 'false', `the 보조 button turns it off (${JSON.stringify(off)})`);
  await g.eval(() => document.getElementById('aimAssist').click());

  // 멸절 (루미나's 필살기) clears the field
  await g.eval(() => (window.__g.state.aim.waveIn = 0));
  await g.seconds(0.3);
  const full = await g.eval(A);
  await g.eval(() => document.getElementById('blast').click());
  await g.seconds(0.1);
  const cleared = await g.eval(A);
  check(f, full.foes > 0 && cleared.foes === 0, `멸절 clears the field (${full.foes} → ${cleared.foes})`);

  // the boss, then the win
  await toBoss(g);
  const boss = await g.eval(A);
  check(
    f,
    boss.phase === 'boss' && boss.boss && boss.boss.hp > 0,
    `the boss comes after the waves (${JSON.stringify(boss.boss)})`,
  );
  await g.seconds(2.5);
  const hit = await g.eval(A);
  check(f, hit.boss.hp < boss.boss.hp, `the shots hit the boss (${boss.boss.hp} → ${hit.boss.hp})`);
  await g.eval(() => (window.__g.state.aim.boss.hp = 1));
  for (let k = 0; k < 40 && (await g.mode()) !== 'result'; k++) await g.seconds(0.25);
  const a = await result(g);
  check(f, a.mode === 'result' && a.title === '격추 성공', `a won 조준전 ends in its result (${a.mode}, ${a.title})`);
  check(f, a.p.stones.low === 3 && a.p.stones.high === 1, `won: 요격전's 돌파석 (${JSON.stringify(a.p.stones)})`);
  check(f, a.p.coins > 0 && (a.p.levels.pungun > 1 || a.p.exp.pungun > 0), `won: 골드 and experience (${a.p.coins})`);
  check(f, a.p.stages === 1, `won: no stage opened (${a.p.stages})`);
  check(f, a.p.aimBest === a.score && a.p.best === 0 && a.p.raidBest === 0, `its own best (${a.p.aimBest})`);

  // a lost run: the gauge empties, no 돌파석
  await g.eval(() => document.getElementById('retry').click());
  const kept = await g.eval(() => document.getElementById('modeAim').classList.contains('on'));
  check(f, kept, 'the lobby keeps the 조준전 tab');
  await g.eval(() => document.getElementById('start').click());
  await g.seconds(3);
  await g.eval(() => {
    const a = window.__g.state.aim;
    a.hp = 1;
    a.orbs.push({ x: 0, h: 0.3, z: 2, vx: 0, vh: 0, vz: -10, r: 0.2, damage: 60, color: '#fff' });
    a.rx = 30;
    a.ry = 80;
    window.__g.profile.aimAssist = false;
  });
  for (let k = 0; k < 20 && (await g.mode()) !== 'result'; k++) await g.seconds(0.25);
  const b = await result(g);
  check(f, b.mode === 'result' && b.title === '전투 종료', `the gauge empty ends the run (${b.mode}, ${b.title})`);
  check(f, b.p.stones.low === 3 && b.p.stones.high === 1, `lost: no 돌파석 (${JSON.stringify(b.p.stones)})`);
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
} finally {
  await browser.close();
}
if (f.length) {
  for (const x of f) console.log('FAIL', x);
  process.exit(1);
}
console.log('PASS 조준전: the aim, the shots, the waves, the gauge, 조준 보조, 필살기, the boss, 돌파석, its own best');
