// End-to-end flow tests on the built single file (run `npm run build:single` first).
// usage: node tests/e2e/run-all.mjs [build.html]
// The run flow (docs/resonance-plan.md): stage select → hero (one a run) → flight ↔ 권능 choice → boss → result.
// Scenario A (S1 베일우드 숲 and S4 에테르 군도): play starts at once, left-right movement only, Q does nothing, a 권능 결정체 opens
//   the 권능 choice (three 권능, new or the next level), levels up to 3, three slots, nothing offered once everything is
//   at its last level; distance → boss → victory; the scene sequence.
// Scenario B: every 공명 기술 does what its level says (shots, blades, cooldowns, windows, reach), and the choice
//   offers only what can still be given.
// Scenario C: stages and saving: a new save opens S1 only, beating S1 opens S2 (once), death → result, 골드 banked.
// Scenario D: 권능 결정체: six at the middle of each tier step, one slot of the row due (its own tier), killed → taken at
//   once → the 권능 choice (also by 각성, and in the boss fight), one that gets away is lost; 필살기 count (no charge),
//   스침 and 근접 처치 counts, the hero's level.
// Scenario E: 골드와 상점 (새 저장, 골드 보관 → 상점 6칸 구매, 무료·골드 새로고침, 저장 코드, 손상된 저장 복구, 다 모으면 영웅 칸 품절).
// Scenario F: 영웅 (시작 영웅 2명, 잠긴 영웅은 미리보기만, 조각으로 합류·성급, 레벨업·최대 레벨, 다음 판 반영).
// Scenario G: 인연 are disconnected (2026-11): no 인연 tile, a 권능 raises no 호감도, the save keeps 호감도.
import { DEFAULT_BUILD, check, launch, openGame } from '../lib/harness.mjs';

const file = process.argv[2] || DEFAULT_BUILD;
const S = () => {
  const s = window.__g.state;
  return {
    mode: window.__g.mode,
    stage: s.stage,
    phase: s.phase,
    coins: s.coins,
    hp: window.__g.player.hp,
    maxHp: window.__g.player.maxHp,
    y: window.__g.player.y,
    hero: s.hero,
    bombs: s.bombs,
    crystals: { ...s.crystals },
    resonances: s.resonances,
    skills: s.skills.map(k => k.id + ':' + k.level),
    seed: window.__g.seed,
  };
};
const SKILL_NAMES = [
  '비전 화살',
  '추적 혜성',
  '칼날 폭풍',
  '환영검',
  '대지 분쇄',
  '마왕의 진노',
  '춤추는 칼날',
  '홍련화',
  '그림자 분신',
  '빛의 창',
];

/** lobby: the hero and the stage card (index, 0 = S1) → 출전: play starts */
async function setup(g, stage = 0, opts = {}) {
  await g.eval(() => window.__g.traceScenes());
  await setupFrom(g, stage, opts);
}
/** from the lobby: the hero (the `hero`-th owned) and the stage card → 출전 */
async function setupFrom(g, stage, { hero = 0 } = {}) {
  await g.hero(hero);
  await g.setOut(stage);
  await g.step(2);
}

/** take a 권능 결정체 (as killing its enemy would): the 권능 choice opens once its flight to the hero ends (1 s;
 *  left open) */
async function crystal(g) {
  await g.eval(() => window.__g.crystal());
  await g.seconds(1.1);
}
/** the 권능 choice's cards: title, tag and text */
const offers = g =>
  g.page.$$eval('#choice button.card', els =>
    els.map(e => ({
      title: e.querySelector('h3')?.textContent ?? '',
      tag: e.querySelector('.tag')?.textContent ?? '',
      text: e.textContent,
    })),
  );

/** stand still until the hero falls (answering any card on the way); capped at 3 minutes of game time */
async function waitForDeath(g) {
  for (let i = 0; i < 180 && (await g.mode()) !== 'result'; i++) {
    if ((await g.mode()) === 'choice') {
      // a 권능 choice: its first card
      await g.eval(() => document.querySelector('#choice .card')?.click());
      await g.eval(() => {
        window.__g.player.inv = 0;
      });
    }
    await g.seconds(1);
  }
}

/** the rest of the distance, the warning, then the boss; returns the phase */
async function reachBoss(g) {
  await g.eval(() => window.__g.skipFlight());
  await g.seconds(4.5);
  return g.state(() => window.__g.state.phase);
}
async function killBoss(g) {
  await g.eval(() => window.__g.killBoss());
  await g.seconds(3.5);
}
/** one weak enemy per count in the field, then a 필살기 kills them all */
const blastKills = (g, n) =>
  g.eval(n => {
    const G = window.__g;
    G.enemies.length = 0;
    for (let i = 0; i < n; i++)
      G.enemies.push({
        x: 240,
        baseX: 240,
        y: 300,
        hp: 1,
        maxHp: 1,
        type: 1,
        rank: 0,
        size: 40,
        r: 18,
        phase: 0,
        hit: 0,
        dead: false,
        row: -1,
      });
    G.state.bombs = Math.max(1, G.state.bombs);
    const button = document.getElementById('blast');
    button.disabled = false;
    button.click();
  }, n);

async function scenarioA(browser, stage, seed) {
  const f = [];
  const g = await openGame(file, { browser, seed });
  const log = [];
  await g.eval(() => window.__g.traceScenes());
  // the lobby opens on the highest open stage: all six in the debug roster
  const lobby = await g.lobby();
  check(
    f,
    lobby.dots === 6 && lobby.on === 6 && /S6/.test(lobby.text) && /녹턴 성/.test(lobby.text) && lobby.start,
    `lobby: six stages, S6 shown first (${JSON.stringify(lobby)})`,
  );
  // the hero is chosen in the lobby (2026-11-30): the arrows turn it, and 출전 starts with it, no screen between
  await g.hero(1);
  const lobbyHero = await g.eval(() => document.getElementById('heroPickName').textContent);
  await g.setOut(stage);
  await g.step(2);
  const setOut = await g.eval(() => ({
    mode: window.__g.mode,
    hero: window.__g.state.hero,
    choice: !document.getElementById('choice').classList.contains('hidden'),
  }));
  check(
    f,
    lobbyHero === '베나티아' && setOut.mode === 'play' && setOut.hero === 'venatia' && !setOut.choice,
    `the lobby's hero sets out at once (${lobbyHero} ${JSON.stringify(setOut)})`,
  );
  let s = await g.state(S);
  check(f, s.seed === seed, `seed forced by URL (#seed=${seed})`);
  check(
    f,
    s.mode === 'play' && s.stage === stage + 1 && s.hero !== 'pungun' && s.bombs === 1 && s.skills.length === 0,
    `S${stage + 1}: play starts at once, one hero (${s.hero}), 필살기 1, no 권능 yet`,
  );
  const hud = await g.eval(() => [
    document.getElementById('stage').textContent,
    document.getElementById('stageName').textContent,
    document.getElementById('questTitle').textContent,
    document.getElementById('questCount').textContent,
  ]);
  check(
    f,
    /^S\d .+ · 결정체 [\d,]+m$/.test(hud[0]) &&
      /권능 0번 · 보스까지/.test(hud[1]) &&
      hud[2] === '결정체' &&
      hud[3] === '0/6',
    `stage box: the way to the next 결정체 and the boss, the 결정체 strip (${hud})`,
  );

  // attack and health are whole numbers from the tier ladder (docs/archive/balance-baseline.md): no distance multiplier
  const stats = await g.eval(() => {
    const G = window.__g,
      d = G.state.distance,
      out = {};
    G.state.distance = 0;
    out.start = G.stats;
    G.state.distance = 10000;
    out.at10km = G.stats;
    G.state.distance = d;
    return out;
  });
  // 2026-12-01: S1 enemies have half the health, S2 20% more than S1 (others as the ladder); the boss 90 s (7200);
  // 2026-12-09: S1 ×0.75 (docs/archive/balance-baseline.md 4-2)
  const factor = { 1: 0.75, 2: 0.6 }[stage + 1] ?? 1,
    tiers = [1, 3, 4, 6, 8, 12].map(n => Math.max(1, Math.round(n * 10 * factor)));
  check(
    f,
    JSON.stringify(stats.start) === JSON.stringify({ attack: 10, tiers, boss: 7200 }) &&
      JSON.stringify(stats.at10km) === JSON.stringify(stats.start),
    `attack 10, tier health ×${factor} of 1·3·4·6·8·12 shots, boss 90 s (7200), no distance multiplier (${JSON.stringify(stats)})`,
  );
  await g.seconds(3);
  const spawned = await g.eval(() => window.__g.enemies.filter(e => !e.boss).map(e => e.maxHp));
  check(
    f,
    spawned.length > 0 && spawned.every(h => Number.isInteger(h)),
    `spawned enemies have whole-number health (${spawned})`,
  );
  // movement is left-right on every stage: up does nothing; Q does nothing either
  const y0 = (await g.state(S)).y;
  await g.page.keyboard.down('ArrowUp');
  await g.seconds(0.5);
  await g.page.keyboard.up('ArrowUp');
  await g.key('q');
  await g.step(2);
  s = await g.state(S);
  check(f, s.y === y0 && s.hero === (await g.eval(() => window.__g.state.hero)), `no up-down movement, no swap`);
  await g.eval(() => window.__g.god());

  // 권능 1: a 결정체 → the 권능 choice: three new 권능
  await g.eval(() => {
    window.__g.pickups.length = 0;
    window.__g.enemies.length = 0;
  });
  await crystal(g);
  let o = await offers(g);
  check(
    f,
    (await g.mode()) === 'choice' &&
      (await g.choiceTitle()) === '권능' &&
      o.length === 3 &&
      new Set(o.map(c => c.title)).size === 3 &&
      o.every(c => SKILL_NAMES.includes(c.title) && c.tag === '새 권능'),
    `a 결정체: the 권능 choice, three new 권능 (${JSON.stringify(o.map(c => c.title + '/' + c.tag))})`,
  );
  const first = o[0].title;
  await g.pick(0);
  await g.step(2);
  s = await g.state(S);
  const chip = await g.eval(() => document.querySelector('#skills .chip')?.textContent);
  check(
    f,
    s.mode === 'play' &&
      s.skills.length === 1 &&
      /:1$/.test(s.skills[0]) &&
      s.resonances === 1 &&
      s.crystals.got === 1 &&
      chip === '1',
    `picked ${first}: held at Lv 1, its chip shows 1 (${s.skills}, chip ${chip})`,
  );

  // 권능 2–3: pick the held 권능's next level each time (when offered), up to Lv 3
  for (let k = 0; k < 2; k++) {
    await crystal(g);
    o = await offers(g);
    const up = o.findIndex(c => c.title === first);
    check(
      f,
      up < 0 || o[up].tag.startsWith(`Lv ${k + 1} → ${k + 2}`),
      `a held 권능 is offered as its next level (${JSON.stringify(o.map(c => c.title + '/' + c.tag))})`,
    );
    if (up >= 0) await g.pick(up);
    else {
      // not offered this time (the roll): take another, and raise it as the choice would have
      await g.pick(0);
      await g.eval(() => window.__g.learn(window.__g.state.skills[0].id));
    }
    await g.step(2);
  }
  s = await g.state(S);
  check(
    f,
    s.skills.some(k => k.endsWith(':3')),
    `a 권능 reached Lv 3 (${s.skills})`,
  );
  // three slots: once full, only the held 권능 are offered; at Lv 3 nothing is left and a 결정체 opens nothing
  const slots = await g.eval(() => {
    const G = window.__g,
      st = G.state,
      free = ['gitan', 'gwanchang', 'eogeom', 'grimja'].filter(id => !st.skills.some(k => k.id === id));
    while (st.skills.length < 3) G.learn(free.shift());
    const full = G.candidates();
    for (const k of st.skills) while (k.level < 3) G.learn(k.id);
    G.learn(st.skills[0].id); // past Lv 3: nothing changes
    return {
      held: st.skills.map(k => k.id),
      full,
      levels: st.skills.map(k => k.level),
      after: G.candidates(),
    };
  });
  check(
    f,
    slots.full.length > 0 &&
      slots.full.every(id => slots.held.includes(id)) &&
      slots.levels.join() === '3,3,3' &&
      slots.after.length === 0,
    `3 slots: only held 권능 offered, Lv 3 is the last, then nothing (${JSON.stringify(slots)})`,
  );
  await crystal(g);
  check(f, (await g.mode()) === 'play', 'nothing left to give: a 결정체 opens no choice');

  // distance → warning → boss → victory
  const phase = await reachBoss(g);
  check(f, phase === 'boss', `the boss comes after the distance (phase ${phase})`);
  await killBoss(g);
  s = await g.state(S);
  const title = await g.page.$eval('#resultTitle', e => e.textContent);
  check(f, s.mode === 'result' && title === '승리', `beating the boss ends the run (${title})`);
  const wantScenes = ['hero', 'stage', ...Array(4).fill(['resonance', 'stage']).flat(), 'result'];
  const got = await g.eval(() => window.__g.sceneLog);
  check(
    f,
    got.join() === wantScenes.join(),
    `scene sequence\n       want ${wantScenes.join(' → ')}\n       got  ${got.join(' → ')}`,
  );
  // the result (2026-12-09): one score and one 골드 total, the boss bonus in it, no bonus rows; the totals count up,
  // so read them once they have landed
  await g.seconds(3);
  const result = await g.eval(() => ({
    text: document.getElementById('result').textContent,
    gold: Number(document.getElementById('bankedCoins').textContent.replace(/,/g, '')),
    coin: document.getElementById('resultCoinIcon').src,
  }));
  check(
    f,
    result.gold >= 300 &&
      /^data:|^blob:|\.(webp|png)/.test(result.coin) &&
      !/정도|사도|기본 점수|보스 처치|기준 점수 달성/.test(result.text),
    `the result shows one 골드 total with its coin, the boss bonus in it, no bonus rows (${JSON.stringify({ gold: result.gold })})`,
  );
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
  log.push(`S${stage + 1}: ${title}, ${s.hero}, skills ${s.skills}`);
  await g.page.close();
  return { name: `A stage ${stage + 1} seed ${seed}`, failures: f, log };
}

async function scenarioB(browser, seed) {
  const f = [];
  const g = await openGame(file, { browser, seed });
  await setup(g, 0);
  await g.eval(() => window.__g.god());
  // each 공명 기술 at Lv 1 and Lv 3 on a quiet field: what it fires, how often, how hard (data/skills.ts)
  const run = (id, level, seconds, before) =>
    g.eval(
      ([id, level, seconds, before]) => {
        const G = window.__g,
          st = G.state,
          D = G.stats.attack;
        G.enemies.length = 0;
        G.hazards.length = 0;
        G.pickups.length = 0;
        G.shots.length = 0;
        st.skills = [{ id, level }];
        // no 권능 결정체 on the way
        st.crystals.placed = 6;
        st.showerSteps = [1, 2, 3, 4, 5, 6];
        st.rowTimer = 1e6;
        G.player.x = G.player.target = 240;
        const dummy = (x, y, hp = 1e6) => {
          const e = {
            x,
            baseX: x,
            y,
            pinY: y,
            hp,
            maxHp: hp,
            type: 1,
            rank: 0,
            size: 80,
            r: 22,
            phase: 0,
            hit: 0,
            dead: false,
            row: -1,
          };
          G.enemies.push(e);
          return e;
        };
        const ctx = { dummy, D, G };
        if (before) new Function('ctx', before)(ctx);
        const shots = [];
        const seen = new Set();
        const frames = Math.round(seconds * 60);
        for (let i = 0; i < frames; i++) {
          window.__step(1);
          // the dummies stay where they were put (rows would carry them down)
          for (const e of G.enemies) if (e.pinY !== undefined) e.y = e.pinY;
          for (const sh of G.shots)
            if (!sh.basic && !seen.has(sh)) (seen.add(sh), shots.push({ kind: sh.kind, damage: sh.damage / D }));
        }
        return {
          shots,
          enemies: G.enemies.map(e => +((e.maxHp - e.hp) / D).toFixed(2)),
          basic: G.shots.filter(x => x.basic).length,
          extra: ctx.extra,
        };
      },
      [id, level, seconds, before],
    );
  const count = (r, kind) => r.shots.filter(x => x.kind === kind).length;
  // (2026-12-01: what sets each 권능 off was reorganised, docs/resonance-plan.md 3장; 홍련화 was removed)
  // 환영검: every 1 s, two phantom blades of 200% → 400% (Lv 3)
  const jan1 = await run('janyoung', 1, 1.5),
    jan3 = await run('janyoung', 3, 1.5);
  check(
    f,
    count(jan1, 'qi') === 4 && jan1.shots.every(x => x.damage === 2) && jan3.shots.every(x => x.damage === 4),
    `환영검: 2 blades a second, 200% → 400% (${count(jan1, 'qi')}, ${jan1.shots[0]?.damage} → ${jan3.shots[0]?.damage})`,
  );
  // 추적 혜성: every 1.5 s, one homing orb of 400% → 800%
  const tae1 = await run('taeguk', 1, 1.6),
    tae3 = await run('taeguk', 3, 1.6);
  check(
    f,
    count(tae1, 'orb') === 2 && tae1.shots.every(x => x.damage === 4) && tae3.shots.every(x => x.damage === 8),
    `추적 혜성: an orb every 1.5 s, 400% → 800% (${count(tae1, 'orb')}, ${tae3.shots[0]?.damage})`,
  );
  // 칼날 폭풍: every 1.2 s, 5 / 9 blades of 170%
  const dobeop1 = await run('art_dobeop', 1, 1),
    dobeop3 = await run('art_dobeop', 3, 1);
  check(
    f,
    count(dobeop1, 'knife') === 5 && count(dobeop3, 'knife') === 9 && Math.abs(dobeop1.shots[0].damage - 1.7) < 1e-9,
    `칼날 폭풍: 5 → 9 blades, 170% (${count(dobeop1, 'knife')}, ${count(dobeop3, 'knife')})`,
  );
  // 빛의 창: a piercing lance of 480%, every 1.2 s → 0.6 s
  const lance1 = await run('gwanchang', 1, 2.45),
    lance3 = await run('gwanchang', 3, 2.45);
  check(
    f,
    count(lance1, 'gang') === 3 && count(lance3, 'gang') === 5 && Math.abs(lance1.shots[0].damage - 4.8) < 1e-9,
    `빛의 창: lances in 2.45 s at Lv 1 / Lv 3 (${count(lance1, 'gang')}, ${count(lance3, 'gang')})`,
  );
  // 춤추는 칼날: for 2 of every 4 s the swords circle the hero and cut an enemy beside him; off, they cut nothing
  const beside = 'ctx.dummy(ctx.G.player.x + 62, ctx.G.player.y - 10);';
  const eogeomOn = await run('eogeom', 1, 1, beside),
    eogeomOff = await run('eogeom', 1, 1, 'ctx.G.state.skills[0].clock = 2.5; ' + beside);
  check(
    f,
    eogeomOn.enemies[0] > 0 && eogeomOff.enemies[0] === 0,
    `춤추는 칼날: cuts while out, nothing while away (${eogeomOn.enemies}, ${eogeomOff.enemies})`,
  );
  // 대지 분쇄: a basic shot landing inside the 근접 ×3 line bursts (500%, once a second); one further up does not.
  // The second dummy stands behind the first, where only the burst reaches it.
  const burstNear = await run(
      'bungsan',
      1,
      0.5,
      'ctx.dummy(240, ctx.G.player.y - 100); ctx.dummy(240, ctx.G.player.y - 160);',
    ),
    burstFar = await run(
      'bungsan',
      1,
      0.5,
      'ctx.dummy(240, ctx.G.player.y - 300); ctx.dummy(240, ctx.G.player.y - 360);',
    );
  check(
    f,
    burstNear.enemies[1] === 5 && burstFar.enemies[1] === 0,
    `대지 분쇄: one burst of 500% from a hit inside the 근접 ×3 line only (${burstNear.enemies}, ${burstFar.enemies})`,
  );
  // event skills: 비전 화살 (a step, once a 0.6 s), 대지 분쇄's reach (80 → 120), 마왕의 진노 (every 10th kill of a 연속 처치)
  const ev = await g.eval(() => {
    const G = window.__g,
      st = G.state,
      D = G.stats.attack,
      out = {};
    const fire = (id, level, type, data) => {
      G.shots.length = 0;
      st.skills = [{ id, level }];
      G.trig(type, data);
      G.trig(type, data); // again at once: within the gap, nothing
      return G.shots.filter(x => !x.basic).map(x => x.damage / D);
    };
    out.gitan = [fire('gitan', 1, 'step', { x: 240 }), fire('gitan', 3, 'step', { x: 240 })];
    const dummy = (x, y, hp = 1e6) => {
      const e = {
        x,
        baseX: x,
        y,
        hp,
        maxHp: hp,
        type: 1,
        rank: 0,
        size: 80,
        r: 0,
        phase: 0,
        hit: 0,
        dead: false,
        row: -1,
      };
      G.enemies.push(e);
      return e;
    };
    // 대지 분쇄: a burst at (240, 500); an enemy 90 px away is reached at Lv 3 (radius 120), not at Lv 1 (80)
    const reach = level => {
      G.enemies.length = 0;
      const e = dummy(330, 500);
      st.skills = [{ id: 'bungsan', level }];
      G.trig('nearHit', { e: { x: 240, y: 500 } });
      return +((e.maxHp - e.hp) / D).toFixed(2);
    };
    out.bungsan = [reach(1), reach(3)];
    // 마왕의 진노: the 10th kill of a 연속 처치 strikes the strongest enemy's column (900% → 1800%); the 9th does not
    const cheonma = level => {
      G.enemies.length = 0;
      G.shots.length = 0;
      st.skills = [{ id: 'art_cheonma', level }];
      const weak = dummy(120, 300, 0.01),
        strong = dummy(360, 300, 2e6),
        ninth = dummy(200, 300, 0.01);
      st.combo = 8;
      st.comboTimer = 2;
      G.kill(ninth);
      const at9 = strong.maxHp - strong.hp;
      G.kill(weak);
      return [at9, +((strong.maxHp - strong.hp) / D).toFixed(2), st.combo];
    };
    out.cheonma = [cheonma(1), cheonma(3)];
    return out;
  });
  check(
    f,
    ev.gitan[0].length === 2 && ev.gitan[1].length === 4 && ev.gitan[0].every(d => d === 2),
    `비전 화살: 2 → 4 orbs a step, 200% (${JSON.stringify(ev.gitan)})`,
  );
  check(f, ev.bungsan.join() === '0,5', `대지 분쇄: radius 80 → 120, 500% (${ev.bungsan})`);
  check(
    f,
    JSON.stringify(ev.cheonma) === '[[0,9,10],[0,18,10]]',
    `마왕의 진노: the 10th kill of a 연속 처치, the strongest only, 900% → 1800% (${JSON.stringify(ev.cheonma)})`,
  );
  // 그림자 분신: a 스침 calls two clones for 3 s (Lv 3: 5 s); a 스침 while on or within 8 s of the call does nothing
  const clone = await g.eval(() => {
    const G = window.__g,
      st = G.state,
      out = [];
    const volley = () => {
      G.enemies.length = 0;
      G.shots.length = 0;
      G.player.fire = 0;
      window.__step(1);
      return G.shots.filter(x => x.basic).length;
    };
    const wait = s => {
      for (let i = 0; i < Math.round(s * 60); i++) {
        G.enemies.length = 0;
        window.__step(1);
      }
    };
    for (const level of [1, 3]) {
      st.skills = [{ id: 'grimja', level }];
      const row = [volley()];
      G.trig('graze', {});
      row.push(volley());
      wait(level === 1 ? 3.1 : 5.1);
      row.push(volley());
      G.trig('graze', {}); // within 8 s of the call: nothing
      row.push(volley());
      wait(5); // past 8 s since the call
      G.trig('graze', {});
      row.push(volley());
      out.push(row);
    }
    return out;
  });
  check(
    f,
    JSON.stringify(clone) === '[[1,3,1,1,3],[1,3,1,1,3]]',
    `그림자 분신: a 스침 calls clones for 3 s / 5 s, again after 8 s (${JSON.stringify(clone)})`,
  );
  // each hero's 필살기 (data/blasts.ts): 멸절 clears the screen with 1.5 s of invulnerability; 베나티아's 유도 다발 (her
  // colour; 타임 스톱 is no hero's since 2026-12-09); 골드 비 drops 50 골드; 유도 다발 fires homing swords 3 s (no invulnerability but 멸절)
  const blasts = await g.eval(() => {
    const G = window.__g,
      st = G.state,
      out = {};
    // (타임 스톱 is kept for a later hero, 2026-12-09: tried on 철혈, a hidden hero with none of his own)
    G.heroes.cheolhyeol.blast = 'timestop';
    for (const hero of ['pungun', 'venatia', 'yeoncheong', 'ayeong', 'cheolhyeol']) {
      st.hero = hero;
      st.skills = [];
      st.timeStop = st.volley = 0;
      G.enemies.length = 0;
      G.shots.length = 0;
      G.pickups.length = 0;
      G.player.inv = 0;
      const e = {
        x: 120,
        baseX: 120,
        y: 250,
        hp: 1e6,
        maxHp: 1e6,
        type: 1,
        rank: 0,
        size: 80,
        r: 22,
        phase: 0,
        hit: 0,
        dead: false,
        row: -1,
      };
      G.enemies.push(e);
      st.bombs = 1;
      const button = document.getElementById('blast');
      button.disabled = false;
      button.click();
      const now = {
        bombs: st.bombs,
        inv: G.player.inv > 1,
        dead: e.dead,
        stop: st.timeStop,
        coins: G.pickups.filter(p => p.kind === 'coin').length,
      };
      const y = e.y;
      window.__step(60);
      now.still = e.y === y;
      now.swords = G.shots.filter(x => x.kind === 'sword').length > 0;
      now.swordColor = G.shots.find(x => x.kind === 'sword')?.color;
      out[hero] = now;
    }
    st.hero = 'pungun';
    st.timeStop = st.volley = 0;
    delete G.heroes.cheolhyeol.blast;
    return out;
  });
  check(
    f,
    blasts.pungun.dead && blasts.pungun.inv && blasts.pungun.bombs === 0,
    `멸절: the enemy is gone, 1.5 s invulnerable (${JSON.stringify(blasts.pungun)})`,
  );
  check(
    f,
    blasts.venatia.swords && blasts.venatia.swordColor === '#a9c4ff' && !blasts.venatia.stop && !blasts.venatia.inv,
    `베나티아's 유도 다발 (2026-12-09, was 타임 스톱): homing swords in her colour (${JSON.stringify(blasts.venatia)})`,
  );
  check(
    f,
    blasts.cheolhyeol.stop === 5 && blasts.cheolhyeol.still && !blasts.cheolhyeol.dead && !blasts.cheolhyeol.inv,
    `타임 스톱 (kept for a later hero): 5 s, the enemy stands still (${JSON.stringify(blasts.cheolhyeol)})`,
  );
  check(
    f,
    blasts.yeoncheong.coins === 50 && !blasts.yeoncheong.still && !blasts.yeoncheong.inv,
    `골드 비: 50 골드, the field goes on (${JSON.stringify(blasts.yeoncheong)})`,
  );
  check(f, blasts.ayeong.swords && !blasts.ayeong.inv, `유도 다발: homing swords (${JSON.stringify(blasts.ayeong)})`);
  // 골디나's trait (yeoncheong): two 골드 a kill; 루미나 (pungun) has no trait
  const coins = await g.eval(() => {
    const G = window.__g,
      st = G.state;
    st.hero = 'yeoncheong';
    st.coinFrac = 0;
    const two = G.coinsForKill();
    st.hero = 'pungun';
    return two;
  });
  check(f, coins === 2, `골디나: 골드 ×2 a kill (${coins})`);
  // the choice offers only what can still be given, never twice the same
  const rolls = await g.eval(() => {
    const G = window.__g,
      st = G.state,
      out = [];
    st.skills = [
      { id: 'gitan', level: 3 },
      { id: 'grimja', level: 1 },
    ];
    for (let i = 0; i < 50; i++) out.push(G.rollChoices());
    return out;
  });
  check(
    f,
    rolls.every(r => r.length === 3 && new Set(r).size === 3 && !r.includes('gitan')),
    `offers: three different, never a skill at Lv 3 (${JSON.stringify(rolls.slice(0, 3))})`,
  );
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
  await g.page.close();
  return { name: `B seed ${seed}`, failures: f, log: [] };
}

// Scenario C: stages and the save. A new save opens S1 only; beating S1 opens S2 (once); death opens nothing.
async function scenarioC(browser, seed) {
  const f = [];
  const g = await openGame(file, { browser, seed, roster: false });
  const P = () => g.state(() => JSON.parse(JSON.stringify(window.__g.profile)));
  check(f, (await P()).stages === 1, 'a new save opens S1');
  await g.eval(() => window.__g.traceScenes());
  // the lobby: S1, and S2 locked behind the arrow (출전 off there)
  let lobby = await g.lobby();
  await g.eval(() => document.getElementById('stageNext').click());
  const next = await g.lobby();
  check(
    f,
    lobby.dots === 2 && lobby.on === 1 && lobby.start && next.locked && !next.start && /잠김/.test(next.text),
    `only S1 can set out; S2 shows locked (${JSON.stringify([lobby, next])})`,
  );
  await setupFrom(g, 0);
  await g.eval(() => window.__g.god());
  await reachBoss(g);
  await killBoss(g);
  const won = await P();
  check(f, won.stages === 2, `beating S1 opens S2 (${won.stages})`);
  check(f, won.coins >= 300, `a victory banks the clear bonus (${won.coins})`);
  // S1 again: nothing more opens. 메인으로 goes back to the lobby, which shows S2 (the highest open) first
  await g.eval(() => document.getElementById('retry').click());
  await g.step(2);
  lobby = await g.lobby();
  check(
    f,
    (await g.mode()) === 'title' && lobby.dots === 3 && lobby.on === 2 && lobby.start,
    `back in the lobby: S1 and S2 open, S2 first, S3 locked (${JSON.stringify(lobby)})`,
  );
  await setupFrom(g, 0);
  await g.eval(() => window.__g.god());
  await reachBoss(g);
  await killBoss(g);
  check(f, (await P()).stages === 2, 'beating S1 again opens nothing more');
  // death on S2: the result screen, 골드 banked, no stage opened
  await g.eval(() => document.getElementById('retry').click());
  await g.step(2);
  await setupFrom(g, 1);
  await g.eval(() => {
    window.__g.state.coins = 300;
    // no 권능 결정체 on the way
    window.__g.state.crystals.placed = 6;
    window.__g.player.hp = 1;
    window.__g.player.inv = 0;
  });
  const before = (await P()).coins;
  await waitForDeath(g);
  const title = await g.page.$eval('#resultTitle', e => e.textContent);
  const left = await g.state(() => window.__g.state.coins);
  const p = await P();
  check(f, title === '전투 종료', `defeat title (got ${title})`);
  const run = await g.state(() => [window.__g.state.distance, window.__g.stageDistance]);
  check(f, run[0] <= run[1] + 1, `on defeat the run had not reached the boss (${run})`);
  check(
    f,
    p.coins === before + left && p.stages === 2,
    `death banks the 골드 and opens nothing (${before} + ${left} → ${p.coins})`,
  );
  const got = await g.eval(() => window.__g.sceneLog);
  check(f, got.at(-2) === 'stage' && got.at(-1) === 'result', 'scene sequence ends stage → result');
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
  await g.page.close();
  return { name: `C seed ${seed}`, failures: f, log: [] };
}

async function scenarioD(browser, seed) {
  const f = [];
  const g = await openGame(file, { browser, seed });
  await setup(g, 0);
  await g.eval(() => window.__g.god());
  // six 권능 결정체, one in the middle of each tier step
  const at = await g.eval(() => ({
    at: [0, 1, 2, 3, 4, 5].map(k => Math.round(window.__g.crystalAt(k))),
    length: window.__g.stageDistance,
  }));
  check(
    f,
    at.at.every((d, k) => Math.abs(d - (at.length * (k + 0.5)) / 6) < 1),
    `결정체 at the middle of each sixth of ${at.length} m (${at.at})`,
  );
  // its distance reached: the next row carries it in one slot (not a 보물상자), at that slot's own tier
  const placed = await g.eval(() => {
    const G = window.__g,
      st = G.state;
    st.showerSteps = [1, 2, 3, 4, 5, 6];
    G.enemies.length = 0;
    st.distance = G.crystalAt(0) - 50;
    st.rowTimer = 0;
    window.__step(1);
    const before = G.enemies.filter(e => e.crystal).length;
    G.enemies.length = 0;
    st.distance = G.crystalAt(0) + 1;
    st.rowTimer = 0;
    window.__step(1);
    const row = G.enemies.filter(e => e.row === Math.max(...G.enemies.map(x => x.row)));
    const c = row.filter(e => e.crystal);
    return {
      before,
      inRow: row.length,
      crystal: c.length,
      chest: c.some(e => e.chest),
      tierOk: c.every(e => e.tier >= 1 && e.maxHp === G.stats.tiers[e.tier - 1]),
      placed: st.crystals.placed,
    };
  });
  check(
    f,
    placed.before === 0 && placed.crystal === 1 && !placed.chest && placed.tierOk && placed.placed === 1,
    `the row due carries one 결정체 at its own tier (${JSON.stringify(placed)})`,
  );
  // killed: taken at once, and the 권능 choice opens at the next step
  await g.eval(() => {
    const G = window.__g;
    G.kill(G.enemies.find(e => e.crystal));
  });
  let s = await g.state(S);
  check(f, s.crystals.got === 1 && s.crystals.pending === 1, `killed: taken at once (${JSON.stringify(s.crystals)})`);
  // the crystal flies to the hero first (1 s, the fight goes on), then the choice opens
  await g.seconds(0.9);
  const flying = await g.mode();
  await g.seconds(0.2);
  check(
    f,
    flying === 'play' && (await g.mode()) === 'choice' && (await g.choiceTitle()) === '권능',
    `the 권능 choice opens after the 1 s flight (${flying} at 0.9 s)`,
  );
  await g.pick(0);
  await g.step(2);
  // one that gets away is lost; one that 각성 cuts down is taken
  const lost = await g.eval(() => {
    const G = window.__g,
      st = G.state,
      out = {};
    G.enemies.length = 0;
    st.distance = G.crystalAt(1) + 1;
    st.rowTimer = 0;
    window.__step(1);
    const e = G.enemies.find(x => x.crystal);
    e.y = 2000;
    window.__step(2);
    out.away = { got: st.crystals.got, placed: st.crystals.placed };
    G.enemies.length = 0;
    st.distance = G.crystalAt(2) + 1;
    st.rowTimer = 0;
    window.__step(1);
    G.kill(
      G.enemies.find(x => x.crystal),
      true,
    );
    out.hyper = { got: st.crystals.got, pending: st.crystals.pending };
    return out;
  });
  check(
    f,
    lost.away.got === 1 && lost.away.placed === 2 && lost.hyper.got === 2 && lost.hyper.pending === 1,
    `a 결정체 that gets away is lost; one cut down by 각성 is taken (${JSON.stringify(lost)})`,
  );
  await g.seconds(1.1); // the 1 s flight, then the choice
  if ((await g.mode()) === 'choice') await g.pick(0);
  await g.step(2);
  // a 필살기 counts down with no charge
  await blastKills(g, 3);
  s = await g.state(S);
  check(f, s.bombs === 0, `필살기 used: count 1 → 0, no charge (${s.bombs})`);
  // 스침 on enemies: one enemy passing close beside counts once, slipping between two counts twice
  const grazes = await g.eval(() => {
    const G = window.__g,
      st = G.state,
      out = [];
    for (const sides of [[1], [-1, 1]]) {
      G.enemies.length = 0;
      G.hazards.length = 0;
      G.player.x = G.player.target = 240;
      G.player.fire = 99;
      for (const side of sides)
        G.enemies.push({
          x: 240 + side * 45,
          baseX: 240 + side * 45,
          y: G.player.y - 60,
          hp: 999,
          maxHp: 999,
          type: 1,
          rank: 0,
          size: 80,
          r: 22,
          phase: 0,
          hit: 0,
          dead: false,
          row: -1,
        });
      const before = st.grazes;
      window.__step(40);
      out.push(st.grazes - before);
    }
    G.player.fire = 0;
    return out;
  });
  check(f, grazes.join() === '1,2', `스침: one enemy beside 1, between two 2 (${grazes})`);
  // 근접 처치: a kill within the 근접 ×3 line (154px above the player) counts, one further up does not
  const near = await g.eval(() => {
    const G = window.__g,
      st = G.state,
      out = [];
    for (const dy of [120, 260]) {
      G.enemies.length = 0;
      G.hazards.length = 0;
      G.player.x = G.player.target = 240;
      const e = {
        x: 240,
        baseX: 240,
        y: G.player.y - dy,
        hp: 999,
        maxHp: 999,
        type: 1,
        rank: 0,
        size: 80,
        r: 22,
        phase: 0,
        hit: 0,
        dead: false,
        row: -1,
      };
      G.enemies.push(e);
      const before = st.stats?.nearKill || 0;
      e.hp = 0.01;
      G.player.fire = 0;
      for (let i = 0; i < 30 && !e.dead; i++) window.__step(1);
      out.push([e.dead, (st.stats?.nearKill || 0) - before]);
    }
    return out;
  });
  check(f, JSON.stringify(near) === '[[true,1],[true,0]]', `근접 처치 within 154px only (${JSON.stringify(near)})`);
  // the hero's level sets the attack (+1 a level), one shot a volley
  const byLevel = await g.eval(() => {
    const G = window.__g,
      st = G.state,
      id = st.hero,
      out = [];
    // no 공명 기술 (그림자 분신 would add clones to the volley)
    st.skills.length = 0;
    for (const level of [1, 9, 10, 20]) {
      st.meta.levels[id] = level;
      G.enemies.length = 0;
      G.shots.length = 0;
      G.player.fire = 0;
      window.__step(1);
      out.push([G.stats.attack, G.shots.filter(s => s.basic).length]);
    }
    st.meta.levels[id] = 1;
    return out;
  });
  check(
    f,
    JSON.stringify(byLevel) === '[[10,1],[18,1],[19,1],[29,1]]',
    `levels 1, 9, 10, 20: attack +1 a level, one shot a volley (${JSON.stringify(byLevel)})`,
  );
  // a 결정체 taken in the boss fight opens its 권능 choice there
  const phase = await reachBoss(g);
  const held = (await g.state(S)).skills.length;
  await crystal(g);
  check(
    f,
    phase === 'boss' && (await g.mode()) === 'choice' && (await g.choiceTitle()) === '권능',
    `in the boss fight: the 권능 choice (${phase})`,
  );
  await g.pick(0);
  await g.step(2);
  s = await g.state(S);
  check(f, s.mode === 'play' && s.skills.join().split(',').length >= held, `the 권능 is learned (${s.skills})`);
  await g.eval(() => (window.__g.state.bombs = 1));
  await g.step(10);
  const ring = await g.eval(() => document.getElementById('blast').style.getPropertyValue('--p'));
  check(f, ring === '100', `the 필살기 ring is full while one is left (${ring})`);
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
  await g.page.close();
  return { name: `D seed ${seed}`, failures: f, log: [] };
}

async function scenarioE(browser, seed) {
  const f = [];
  const g = await openGame(file, { browser, seed, roster: false });
  const P = () => g.state(() => JSON.parse(JSON.stringify(window.__g.profile)));
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  let p = await P();
  check(
    f,
    p.coins === 0 &&
      p.heroes.pungun === 1 &&
      sum(p.heroes) === 1 &&
      sum(p.levels) === Object.keys(p.levels).length &&
      sum(p.bonds) === 0 &&
      !('cards' in p),
    `a new save: one starter (루미나) at level 1, no 호감도, no cards (${JSON.stringify(p)})`,
  );
  check(f, !(await g.eval(() => document.getElementById('openTraining'))), '수련 is gone');
  // a run: base values, then die with 700 골드
  await setup(g, 0);
  check(f, (await g.mode()) === 'play', 'the run starts in play');
  const base = await g.state(() => ({ hp: window.__g.player.hp, bombs: window.__g.state.bombs }));
  check(f, base.hp === 1 && base.bombs === 1, `a run starts with the base values (${JSON.stringify(base)})`);
  // die with 700 골드: they are banked as they are (a short run reaches no 기준 점수 tier; no 정·사 bonus any more)
  await g.eval(() => {
    window.__g.state.coins = 700;
    window.__g.player.hp = 1;
    window.__g.player.inv = 0;
  });
  await waitForDeath(g);
  const left = await g.state(() => window.__g.state.coins);
  p = await P();
  await g.seconds(2);
  const settleText = await g.eval(() => document.getElementById('bankedCoins').textContent);
  check(
    f,
    p.coins === left && left >= 700 && settleText === left.toLocaleString('ko-KR'),
    `골드 left at the end is banked and shown (${left} → bank ${p.coins}; shown ${settleText})`,
  );
  // 상점 from the lobby (2026-12-09, it replaced 뽑기): six offers, 영웅 조각 ×2 (two heroes), 장비 ×2, 돌파석 하급 · 상급
  await g.eval(() => document.getElementById('retry').click());
  await g.step(2);
  await g.eval(() => window.__g.loadProfile({ ...window.__g.profile, coins: 5000, shop: { offers: [], freeAt: 0 } }));
  await g.eval(() => document.getElementById('openShop').click());
  const shopView = () =>
    g.eval(() => ({
      tiles: [...document.querySelectorAll('#shopGrid .shop-offer')].length,
      offers: window.__g.profile.shop.offers,
      buttons: [...document.querySelectorAll('#shopGrid [data-buy]')].map(b => [b.disabled, b.textContent]),
      stamps: document.querySelectorAll('#shopGrid .shop-stamp').length,
      refresh: document.getElementById('shopRefresh').textContent,
      refreshOff: document.getElementById('shopRefresh').disabled,
      msg: document.getElementById('shopMsg').textContent,
      freeAt: window.__g.profile.shop.freeAt,
    }));
  let shop = await shopView();
  check(
    f,
    shop.tiles === 6 &&
      shop.offers.map(o => o.kind).join() === 'hero,hero,gear,gear,stone,stone' &&
      shop.offers[0].hero !== shop.offers[1].hero &&
      shop.offers[4].stone === 'low' &&
      shop.offers[5].stone === 'high' &&
      shop.offers.every(o => !o.sold) &&
      shop.refresh === '무료 새로고침',
    `the 상점: six offers, the free 새로고침 ready (${JSON.stringify(shop)})`,
  );
  // buying every offer: each costs its price once and gives what it shows
  p = await P();
  const gearPrice = [200, 600, 1500],
    cost = 150 * 2 + gearPrice[shop.offers[2].grade - 1] + gearPrice[shop.offers[3].grade - 1] + 300 + 800;
  for (let i = 0; i < 6; i++) await g.eval(i => document.querySelector(`[data-buy="${i}"]`).click(), i);
  let q = await P();
  shop = await shopView();
  check(
    f,
    q.coins === p.coins - cost &&
      sum(q.heroes) === sum(p.heroes) + 2 &&
      q.gear.length === p.gear.length + 2 &&
      q.stones.low === p.stones.low + 3 &&
      q.stones.high === p.stones.high + 2,
    `buying all six: ${cost} 골드 for 2 pieces, 2 gear, 하급 3 · 상급 2 (${p.coins} → ${q.coins})`,
  );
  check(
    f,
    shop.offers.every(o => o.sold) &&
      shop.stamps === 6 &&
      shop.buttons.every(([off, t]) => off && t === '구매 완료') &&
      /상급 돌파석 \+2/.test(shop.msg),
    `bought offers are stamped and off; the line says what came (${JSON.stringify(shop.buttons)}, ${shop.msg})`,
  );
  // 새로고침: free once, then 100 골드 until the hour is up
  const now = await g.eval(() => Date.now());
  await g.eval(() => document.getElementById('shopRefresh').click());
  q = await P();
  shop = await shopView();
  check(
    f,
    q.coins === p.coins - cost &&
      shop.offers.every(o => !o.sold) &&
      shop.freeAt >= now + 3590000 &&
      /100/.test(shop.refresh),
    `the free 새로고침: new offers, the next free one in an hour (${shop.freeAt - now} ms, ${shop.refresh})`,
  );
  await g.eval(() => document.getElementById('shopRefresh').click());
  check(f, (await P()).coins === q.coins - 100, `a second 새로고침 costs 100 골드 (${q.coins} → ${(await P()).coins})`);
  await g.eval(() => document.getElementById('shopClose').click());
  const hubWait = await g.eval(() => [
    document.getElementById('hubShop').textContent,
    document.getElementById('hubBadge').classList.contains('hidden'),
  ]);
  check(f, /분 뒤 무료/.test(hubWait[0]) && hubWait[1], `the hub shows the wait, no mark (${hubWait})`);
  // short of 골드: offers and 새로고침 are off; when the hour is up the free one is back
  await g.eval(() => window.__g.loadProfile({ ...window.__g.profile, coins: 50 }));
  await g.eval(() => document.getElementById('openShop').click());
  shop = await shopView();
  check(f, shop.refreshOff && shop.buttons.every(([off]) => off), 'short of 골드: offers and 새로고침 are off');
  await g.eval(() => document.getElementById('shopClose').click());
  await g.eval(() =>
    window.__g.loadProfile({ ...window.__g.profile, shop: { ...window.__g.profile.shop, freeAt: Date.now() - 1 } }),
  );
  await g.eval(() => document.getElementById('openShop').click());
  shop = await shopView();
  check(
    f,
    !shop.refreshOff && shop.refresh === '무료 새로고침',
    `an hour later the free 새로고침 is back (${shop.refresh})`,
  );
  await g.eval(() => document.getElementById('shopClose').click());
  const hub = await g.eval(() => [
    document.getElementById('hubHeroes').textContent,
    document.getElementById('openCards').classList.contains('hidden'),
    document.getElementById('hubShop').textContent,
    document.getElementById('hubBadge').classList.contains('hidden'),
  ]);
  check(
    f,
    // (the 4 heroes in play: 루미나, 베나티아, 로잘리아, 골디나)
    /\/ 4/.test(hub[0]) && hub[1] && hub[2] === '무료 새로고침' && !hub[3],
    `the title shows the counts, no 인연 tile, the free 새로고침 marked (${hub})`,
  );
  const heroShare = sum((await P()).heroes) - 1;
  // save code (설정): export, wipe, import
  p = await P();
  await g.eval(() => document.getElementById('openSettings').click());
  const code = await g.eval(() => document.getElementById('saveCode').value);
  check(f, code.startsWith('PUNGUN3:'), 'save code has the new prefix');
  await g.eval(() => window.__g.loadProfile({}));
  check(f, (await P()).coins === 0, 'profile wiped');
  await g.eval(code => {
    document.getElementById('saveCode').value = code;
    document.getElementById('saveLoad').click();
  }, code);
  check(f, JSON.stringify(await P()) === JSON.stringify(p), 'save code restores the profile (with the 상점)');
  await g.eval(() => {
    document.getElementById('saveCode').value = 'not a save code';
    document.getElementById('saveLoad').click();
  });
  check(f, JSON.stringify(await P()) === JSON.stringify(p), 'a wrong code changes nothing');
  await g.eval(() => document.getElementById('settingsBack').click());
  // repair: pieces capped at 15, the starters keep their first piece, junk becomes 0
  await g.eval(() =>
    window.__g.loadProfile({
      coins: -5,
      heroes: { pungun: 0, unhak: 99, cheolhyeol: 3 },
      levels: { pungun: 'x', unhak: 99, cheolhyeol: 40 },
      bonds: { dosa: 'x', monk: 3.7 },
      cards: { dosa: 6 },
      stages: 'x',
    }),
  );
  p = await P();
  check(
    f,
    p.coins === 0 &&
      p.heroes.pungun === 1 &&
      p.heroes.unhak === 15 &&
      p.levels.pungun === 1 &&
      p.levels.unhak === 50 &&
      p.levels.cheolhyeol === 20 &&
      p.bonds.dosa === 0 &&
      p.bonds.monk === 3 &&
      !('cards' in p) &&
      p.stages === 1,
    `a damaged save is repaired (${JSON.stringify(p)})`,
  );
  await g.eval(() => window.__g.loadProfile({ stages: 40 }));
  check(f, (await P()).stages === 6, 'stages opened are capped at 6');
  // when every hero is at their last 성급 the hero slots are empty; a damaged 상점 rolls new offers
  await g.eval(() =>
    window.__g.loadProfile({
      coins: 5000,
      heroes: Object.fromEntries(Object.keys(window.__g.profile.heroes).map(id => [id, 15])),
      shop: { offers: [{ kind: 'hero', hero: 'nobody' }], freeAt: 'x' },
    }),
  );
  await g.eval(() => document.getElementById('openShop').click());
  shop = await shopView();
  check(
    f,
    shop.offers.length === 6 &&
      shop.offers[0].kind === 'empty' &&
      shop.offers[1].kind === 'empty' &&
      shop.buttons[0][0] &&
      !shop.buttons[2][0] &&
      shop.freeAt === 0,
    `a full collection: hero slots empty, the rest for sale (${JSON.stringify(shop.offers.map(o => o.kind))})`,
  );
  await g.eval(() => document.getElementById('shopClose').click());
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
  await g.page.close();
  return { name: `E seed ${seed}`, failures: f, log: [`bank ${left} → 상점 → hero pieces ${heroShare}`] };
}

// Scenario F: heroes. Two starters; the others are locked until a piece is bought in the 상점; more pieces raise 성급,
// which the next run reads (trait text and snapshot).
async function scenarioF(browser, seed) {
  const f = [];
  const g = await openGame(file, { browser, seed, roster: false });
  // the lobby's hero: its name and whether the arrows show (only with two heroes owned or more)
  const lobbyHero = () =>
    g.eval(() => ({
      name: document.getElementById('heroPickName').textContent,
      arrows: !document.getElementById('heroNext').hidden,
    }));
  // the 캐릭터 menu opens the 영웅 화면 at once (no grid since 2026-11-30); the arrows go through the 4 heroes in play
  // (2026-12-12: 루미나, 베나티아, 로잘리아, 골디나), joined first
  const walk = await g.eval(() => {
    document.getElementById('openRoster').click();
    const out = [];
    for (let k = 0; k < 5; k++) {
      const hs = document.getElementById('heroScreen');
      out.push({
        name: hs.querySelector('#heroScreenName').textContent,
        locked: hs.querySelector('.hero-screen').classList.contains('locked'),
      });
      hs.querySelector('[data-act="next"]').click();
    }
    document.querySelector('#heroScreen [data-act="close"]').click();
    return {
      out,
      grid: !document.getElementById('collection').classList.contains('hidden'),
      mode: window.__g.mode,
    };
  });
  check(
    f,
    !walk.grid &&
      walk.mode === 'title' &&
      walk.out.length === 5 &&
      /루미나/.test(walk.out[0].name) &&
      !walk.out[0].locked &&
      walk.out.slice(1, 4).every(h => h.locked) &&
      /베나티아/.test(walk.out[1].name) &&
      /로잘리아/.test(walk.out[2].name) &&
      /골디나/.test(walk.out[3].name) &&
      walk.out[4].name === walk.out[0].name,
    `캐릭터: the 영웅 화면 at once, 4 heroes by the arrows (1 joined, 3 locked), back to the first (${JSON.stringify(walk)})`,
  );
  // the 영웅 화면 (2026-11-30): name · Lv · 성급 on top, the picture, arrows, and 레벨 · 장비 · 성급 sheets; a locked hero
  // has only 성급
  const popup = i =>
    g.eval(i => {
      document.getElementById('openRoster').click();
      for (let k = 0; k < i; k++) document.querySelector('#heroScreen [data-act="next"]').click();
      const hs = () => document.getElementById('heroScreen');
      const out = {
        head: hs().querySelector('.hero-screen-head').textContent,
        art: hs().querySelector('.hero-screen-art').textContent,
        menu: [...hs().querySelectorAll('.hero-screen-menu [data-sheet]')]
          .map(b => b.textContent + (b.disabled ? '×' : ''))
          .join(),
        level: '',
        shot: false,
        action: '',
      };
      if (!hs().querySelector('[data-sheet="level"]').disabled) {
        hs().querySelector('[data-sheet="level"]').click();
        out.level = hs().querySelector('.hero-sheet').textContent;
        out.shot = !!hs().querySelector('.hero-sheet-info img');
        out.action = hs().querySelector('.hero-sheet .primary').textContent;
      }
      hs().querySelector('[data-sheet="stars"]').click();
      out.stars = hs().querySelector('.hero-sheet').textContent;
      out.track = [...hs().querySelectorAll('.hero-sheet-track li')].map(li => li.className).join();
      hs().querySelector('[data-act="close"]').click();
      return out;
    }, i);
  const owned0 = await popup(0),
    locked0 = await popup(1);
  check(
    f,
    /Lv 1/.test(owned0.head) &&
      /★☆☆☆☆/.test(owned0.head) &&
      owned0.menu === '레벨,장비,성급' &&
      /필살기 「멸절」/.test(owned0.level) &&
      !/특성/.test(owned0.level) &&
      owned0.shot &&
      /공격력 10/.test(owned0.level) &&
      /한계 돌파 · Lv 15까지/.test(owned0.action) &&
      /경험치 0 \/ 400/.test(owned0.level) &&
      /조각 1 \/ 3/.test(owned0.stars) &&
      owned0.track === 'current,next,next,next,next',
    `a joined hero's screen: name · Lv · 성급, 레벨 sheet (shot, attack, 필살기, 경험치, 한계 돌파), 성급 sheet (${JSON.stringify(owned0)})`,
  );
  check(
    f,
    /잠김/.test(locked0.art) && locked0.menu === '레벨×,장비×,성급' && /1개면 합류/.test(locked0.stars),
    `a locked hero's screen: only 성급, which says how to join (${JSON.stringify(locked0)})`,
  );

  // the lobby: one hero owned, so no arrows (locked heroes are never shown there); 출전 sets out with 루미나
  const lobby0 = await lobbyHero();
  check(
    f,
    lobby0.name === '루미나' && !lobby0.arrows,
    `lobby: 루미나, no arrows with one owned (${JSON.stringify(lobby0)})`,
  );
  await g.setOut(0); // S1 베일우드 숲
  await g.step(2);
  check(
    f,
    (await g.mode()) === 'play' && (await g.state(() => window.__g.state.hero)) === 'pungun',
    '출전 starts at once with 루미나',
  );
  if ((await g.mode()) === 'choice') await g.act(0);
  await g.step(2);
  // a piece of 베나티아 (venatia) and pieces of 루미나 (pungun) arrive mid-run (as from the 상점): this run keeps its snapshot
  await g.eval(() => window.__g.loadProfile({ ...window.__g.profile, heroes: { pungun: 6, venatia: 1 } }));
  check(f, (await g.state(() => window.__g.state.meta.heroes.pungun)) === 0, 'the run keeps the 성급 it started with');
  await g.eval(() => {
    window.__g.player.hp = 1;
    window.__g.player.inv = 0;
  });
  await waitForDeath(g);

  // 한계 돌파 on the 영웅 screen (2026-12-08, docs/hero-growth.md): levels come from experience; at the cap (루미나 is
  // ★3 now: Lv 30) 돌파석 and 골드 raise it by 5, and experience kept at the cap is spent at once
  const button = () =>
    g.eval(() => {
      const b = document.querySelector('#heroScreen .hero-sheet .primary');
      return b ? { text: b.textContent, off: b.disabled } : null;
    });
  const openLevel = () =>
    g.eval(() => {
      document.querySelector('#heroScreen [data-act="close"]')?.click();
      document.querySelector('#heroScreen [data-act="close"]')?.click();
      document.getElementById('openRoster').click();
      document.querySelector('#heroScreen [data-sheet="level"]').click();
    });
  await g.eval(() => document.getElementById('retry').click());
  await g.eval(() =>
    window.__g.loadProfile({
      ...window.__g.profile,
      coins: 1000,
      levels: { ...window.__g.profile.levels, pungun: 29 },
      stones: { low: 3, high: 0 },
    }),
  );
  await openLevel();
  const below = await button();
  check(
    f,
    below && /한계 돌파 · Lv 35까지/.test(below.text) && below.off,
    `below the cap the 돌파 waits (${JSON.stringify(below)})`,
  );
  await g.eval(() =>
    window.__g.loadProfile({
      ...window.__g.profile,
      levels: { ...window.__g.profile.levels, pungun: 30 },
      exp: { ...window.__g.profile.exp, pungun: 3400 },
    }),
  );
  await openLevel();
  const ready = await button();
  check(f, ready && !ready.off, `at Lv 30 with 돌파석 and 골드 it can (${JSON.stringify(ready)})`);
  await g.eval(() => document.querySelector('#heroScreen [data-act="break"]').click());
  const broke = await g.state(() => ({
    level: window.__g.profile.levels.pungun,
    breaks: window.__g.profile.breaks.pungun,
    exp: window.__g.profile.exp.pungun,
    coins: window.__g.profile.coins,
    low: window.__g.profile.stones.low,
    detail: document.getElementById('heroScreen').textContent,
  }));
  check(
    f,
    broke.breaks === 1 &&
      broke.level === 31 &&
      broke.exp === 100 &&
      broke.coins === 500 &&
      broke.low === 0 &&
      /Lv 31 \/ 35/.test(broke.detail),
    `한계 돌파: cap 35, the 3,400 kept spent on Lv 31 (3,300), 골드 and 돌파석 paid (${JSON.stringify({ ...broke, detail: broke.detail.slice(0, 60) })})`,
  );
  await g.eval(() =>
    window.__g.loadProfile({ ...window.__g.profile, levels: { ...window.__g.profile.levels, pungun: 2 } }),
  );
  await g.eval(() => document.querySelector('#heroScreen [data-act="close"]').click());

  // next run: 베나티아 joined, 루미나 ★3 (6 pieces) and Lv 2 in the preview and the snapshot
  // the last run's hero (루미나) sets out again
  await g.setOut(0);
  await g.step(2);
  check(f, (await g.state(() => window.__g.state.hero)) === 'pungun', 'next run: the last run’s hero again');
  const level = await g.state(() => window.__g.state.meta.heroes);
  check(f, level.pungun === 2 && level.venatia === 0, `snapshot has 성급 − 1 (${JSON.stringify(level)})`);
  const lv = await g.state(() => ({ level: window.__g.state.meta.levels.pungun, attack: window.__g.stats.attack }));
  check(f, lv.level === 2 && lv.attack === 11, `the run takes Lv 2: attack 11 (${JSON.stringify(lv)})`);
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
  await g.page.close();
  return { name: `F seed ${seed}`, failures: f, log: [] };
}

// Scenario G: 인연 are disconnected while 권능 replace them (2026-11): no 인연 tile on the title, a 권능 raises
// no 호감도, the save keeps the 호감도 it had, and no 인연 skill is offered.
async function scenarioG(browser, seed) {
  const f = [];
  const g = await openGame(file, { browser, seed, roster: false });
  await g.eval(() =>
    window.__g.loadProfile({
      ...window.__g.profile,
      bonds: { dosa: 4, yakseon: 1 },
      heroes: { pungun: 1 },
    }),
  );
  const tile = await g.eval(() => document.getElementById('openCards').classList.contains('hidden'));
  check(f, tile, 'the 인연 tile is hidden on the title');
  await setup(g, 0);
  await g.eval(() => window.__g.god());
  await crystal(g);
  const titles = (await offers(g)).map(c => c.title);
  check(
    f,
    titles.length === 3 && titles.every(t => SKILL_NAMES.includes(t)),
    `the choice offers only 권능 (${titles})`,
  );
  await g.pick(0);
  await g.step(2);
  const p = await g.state(() => JSON.parse(JSON.stringify(window.__g.profile.bonds)));
  check(
    f,
    p.dosa === 4 && p.yakseon === 1 && Object.values(p).reduce((a, b) => a + b, 0) === 5,
    `a 권능 raises no 호감도; the save keeps it (${JSON.stringify(p)})`,
  );
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
  await g.page.close();
  return { name: `G seed ${seed}`, failures: f, log: [] };
}

// Scenario H: the row gap (2 s → 0.8 s with
// distance), pickups pop up and fall with no magnet, the 자석 and 점수 두 배 items (5 s, retaken = full time), one
// 골드 a kill, 각성 rows by distance (골드 only), and the 기준 점수 of every stage.
async function scenarioH(browser, seed) {
  const f = [];
  const g = await openGame(file, { browser, seed });
  await setup(g, 0);
  await g.eval(() => window.__g.god());
  // row gap: 2 s at the start, 0.8 s at the boss, even in between; the real timer follows it
  const gaps = await g.eval(() => [0, 6000, 12000, 20000].map(m => window.__g.rowGap(m, 12000)));
  check(f, gaps.join() === '1.7,1.575,1.45,1.45', `row gap 1.7 → 1.45 s with the stage's progress (${gaps})`);
  await g.eval(() => {
    // no 운석 소나기 (it holds rows back at a step's end)
    window.__g.state.showerSteps = [1, 2, 3, 4, 5, 6];
    window.__g.state.distance = window.__g.stageDistance / 2;
    window.__g.state.rowTimer = 0;
  });
  await g.step(1);
  const rowTimer = await g.state(() => window.__g.state.rowTimer);
  check(f, Math.abs(rowTimer - 1.575) < 0.02, `the row timer half way through the stage is 1.575 s (${rowTimer})`);
  // pickups: no magnet by default; a pickup pops up, then falls, and is not pulled toward the hero
  const P = () =>
    g.state(() => {
      const p = window.__g.pickups[0],
        pl = window.__g.player;
      return p ? { x: p.x, y: p.y, vy: p.vy, kind: p.kind, px: pl.x, py: pl.y } : null;
    });
  await g.eval(() => {
    window.__g.enemies.length = 0;
    window.__g.pickups.length = 0;
    window.__g.state.rowTimer = 99;
    const pl = window.__g.player;
    window.__g.addPickup('coin', pl.x + 110, pl.y - 260);
  });
  const p0 = await P();
  await g.step(12);
  const p1 = await P();
  // it falls fast (gravity 1800): look at it 0.7 s in, before it leaves the screen
  await g.step(30);
  const p2 = await P();
  check(
    f,
    p0.vy < 0 && p0.y - p1.y > 60 && p2.vy > 0 && p2.y > p1.y && Math.abs(p2.x - p0.x) < 160,
    `a pickup pops up, then falls, not pulled in (${JSON.stringify([p0, p1, p2])})`,
  );
  // no magnet in 각성 either
  await g.eval(() => {
    window.__g.pickups.length = 0;
    window.__g.state.rowTimer = 99;
    window.__g.state.hyper = 1;
    const pl = window.__g.player;
    window.__g.addPickup('coin', pl.x + 110, pl.y - 260);
  });
  const q0 = await P();
  await g.step(30);
  const q1 = await P();
  await g.eval(() => (window.__g.state.hyper = 0));
  check(
    f,
    q1 && Math.abs(q1.px + 110 - q1.x) < 60 && q1.y < q1.py - 100,
    `각성 does not pull 골드 in (${JSON.stringify([q0, q1])})`,
  );
  // the 자석 item: 3 s, pickups within reach are pulled in
  await g.eval(() => {
    window.__g.pickups.length = 0;
    const pl = window.__g.player;
    window.__g.addPickup('magnet', pl.x, pl.y);
  });
  await g.step(1);
  let s = await g.state(() => ({ magnet: window.__g.state.magnet, coins: window.__g.state.coins }));
  check(f, Math.abs(s.magnet - 5) < 0.05, `자석 runs 5 s (${s.magnet})`);
  await g.eval(() => {
    const pl = window.__g.player;
    // inside the pull (6 × the 스침 거리, about 156 px): it is drawn in
    window.__g.addPickup('coin', pl.x + 80, pl.y - 110);
  });
  await g.step(60);
  const coins = await g.state(() => window.__g.state.coins);
  check(f, coins === s.coins + 1, `자석 pulls a 골드 in (${s.coins} → ${coins})`);
  await g.step(300);
  await g.eval(() => {
    const pl = window.__g.player;
    window.__g.addPickup('magnet', pl.x, pl.y);
  });
  await g.step(1);
  s = await g.state(() => ({ magnet: window.__g.state.magnet }));
  check(f, Math.abs(s.magnet - 5) < 0.05, `retaking 자석 sets it back to 5 s, no stacking (${s.magnet})`);
  // 점수 두 배: a 골드 is worth 20 while it runs
  await g.eval(() => {
    const pl = window.__g.player;
    window.__g.addPickup('double', pl.x, pl.y);
  });
  await g.step(1);
  const before = await g.state(() => ({ score: window.__g.state.score, double: window.__g.state.double }));
  await g.eval(() => {
    const pl = window.__g.player;
    window.__g.addPickup('coin', pl.x, pl.y);
  });
  await g.step(1);
  const after = await g.state(() => window.__g.state.score);
  check(
    f,
    Math.abs(before.double - 5) < 0.05 && after - before.score > 20 && after - before.score < 21,
    `점수 두 배: 5 s, a 골드 scores 20 (+${after - before.score})`,
  );
  // one 골드 a kill (an item drops with 3%, so a few kills are checked)
  const drops = await g.eval(() => {
    const out = [];
    for (let i = 0; i < 5; i++) {
      window.__g.pickups.length = 0;
      const pl = window.__g.player,
        e = {
          x: pl.x,
          y: 100,
          hp: 1,
          maxHp: 1,
          type: 0,
          rank: 0,
          r: 20,
          row: -1,
          dead: false,
          size: 50,
          color: '#fff',
          phase: 0,
          hit: 0,
        };
      window.__g.enemies.push(e);
      window.__g.kill(e);
      out.push(window.__g.pickups.filter(p => p.kind === 'coin').length);
    }
    return out;
  });
  check(
    f,
    drops.every(n => n === 1),
    `a kill drops one 골드 (${drops})`,
  );
  // 각성: rows come by distance (as much faster as it runs), it cuts through them: the kills drop 골드 only (no
  // items). (Its kills counted for no 조짐 before the 권능 결정체; that check went with them.)
  await g.eval(() => {
    const s = window.__g.state;
    window.__g.enemies.length = 0;
    window.__g.pickups.length = 0;
    s.distance = 3000;
    s.rowTimer = 0;
    s.crystals.placed = 6;
    s.stats = {};
    s.hyper = 2;
    // no basic shots: only what 각성 cuts down is counted (shots kill weak rows far up, with 근접 ×2)
    window.__g.player.fire = 1e6;
  });
  const k0 = await g.state(() => window.__g.state.kills);
  // no 근접 × for what 각성 cuts down: no 근접 label while it runs
  const items = [],
    nearLabels = [],
    progs = [];
  for (let i = 0; i < 12; i++) {
    await g.step(10);
    progs.push(await g.state(() => (window.__g.state.hyper > 0 ? window.__g.state.stats.kills || 0 : 0)));
    items.push(...(await g.state(() => window.__g.pickups.filter(p => p.kind !== 'coin').map(p => p.kind))));
    if (i < 11)
      nearLabels.push(...(await g.state(() => window.__g.labels.map(l => l.text).filter(t => t.startsWith('근접')))));
  }
  const h1 = await g.state(() => ({
    kills: window.__g.state.kills,
    stats: window.__g.state.stats,
  }));
  await g.eval(() => (window.__g.player.fire = 0));
  const hyperKills = h1.kills - k0;
  check(
    f,
    hyperKills >= 15 && items.length === 0 && nearLabels.length === 0,
    `2 s of 각성: rows by distance, no items, no 근접 × (${nearLabels} ${progs} ` +
      `${hyperKills} kills, ${JSON.stringify(h1)}, items ${items})`,
  );
  // 기준 점수 of each stage: whole thousands
  const max = await g.eval(() => [1, 2, 3, 4, 5, 6].map(n => window.__g.referenceScore(n)));
  check(
    f,
    max.every(m => m > 0 && m % 1000 === 0),
    `기준 점수 per stage (${max})`,
  );
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
  await g.page.close();
  return { name: `H seed ${seed}`, failures: f, log: [`기준 점수 ${max.join(' · ')}`] };
}

// Scenario I: the Dragon Flight baseline (docs/archive/balance-baseline.md) on S1: the tier ladder by the stage's progress
// (weak slot = the step's tier), rows twice as fast at the boss, 각성 2 s ending in a screen burst that turns
// the enemies into 골드, a 보물상자 bursting into 20 골드, items hanging at the top of their pop, and
// the 운석 warned 2 s ahead.
async function scenarioI(browser, seed) {
  const f = [];
  const g = await openGame(file, { browser, seed });
  await setup(g, 0);
  await g.eval(() => window.__g.god());
  const rows = async p =>
    g.eval(async p => {
      const G = window.__g;
      G.state.distance = p * G.stageDistance;
      // no 운석 소나기 (it holds rows back at a step's end)
      G.state.showerSteps = [1, 2, 3, 4, 5, 6];
      // no 권능 결정체 among them
      G.state.crystals.placed = 6;
      G.enemies.length = 0;
      G.state.rowTimer = 0;
      return null;
    }, p);
  // the ladder: in step k every slot is tier k through the first half, then 1 to 5 slots tier k+1 by fifths of the
  // second half (no slot kept weak); a row's tiers, counted
  const sample = async p => {
    const rowsSeen = [];
    for (let i = 0; i < 4; i++) {
      await rows(p);
      await g.step(1);
      // (the 정예 적 and 보물상자 stand apart from the ladder)
      const ts = await g.state(() => window.__g.enemies.filter(e => !e.chest && !e.elite).map(e => e.tier));
      if (ts.length === 5) rowsSeen.push(ts.sort().join(''));
    }
    return [...new Set(rowsSeen)].join();
  };
  // step 1 (0 to 1/6 of the stage): at 18% all tier 1; at 66% (60 to 70%) two slots tier 2; at 96% all tier 2
  const early = await sample(0.03),
    mid = await sample(0.11),
    late = await sample(0.16),
    top = await sample(0.97);
  check(
    f,
    early === '11111' && mid === '11122' && late === '22222' && top === '66666',
    `tier ladder: step 1 at 18% ${early}, 66% ${mid}, 96% ${late}; step 6 ${top}`,
  );
  // speed: rows come down twice as fast at the boss as at the start
  const fall = async p => {
    await rows(p);
    // no shots: a kill's hit-stop would slow the clock
    await g.eval(() => (window.__g.player.fire = 1e9));
    await g.step(1);
    const a = await g.state(() => ({ y: window.__g.enemies[0]?.y, t: window.__g.state.elapsed }));
    await g.step(30);
    const b = await g.state(() => ({ y: window.__g.enemies[0]?.y, t: window.__g.state.elapsed }));
    return (b.y - a.y) / (b.t - a.t);
  };
  const v0 = await fall(0),
    v1 = await fall(0.995);
  await g.eval(() => (window.__g.player.fire = 0));
  check(f, Math.abs(v0 - 300) < 10 && Math.abs(v1 - 800) < 10, `descent ${Math.round(v0)} → ${Math.round(v1)} px/s`);
  // 각성: 2 s, then the screen bursts: every enemy on it turns into 골드
  await rows(0.5);
  await g.step(2);
  await g.eval(() => {
    const pl = window.__g.player;
    window.__g.addPickup('hyper', pl.x, pl.y);
  });
  await g.step(1);
  const hyper = await g.state(() => window.__g.state.hyper);
  await g.eval(() => (window.__g.state.rowTimer = 99));
  await g.eval(() => {
    // a row just entering the screen when 각성 ends
    window.__g.state.hyper = 0.02;
    for (const e of window.__g.enemies) e.y = 120;
  });
  const before = await g.state(() => window.__g.enemies.filter(e => !e.dead).length);
  await g.step(3);
  const after = await g.state(() => ({
    alive: window.__g.enemies.filter(e => !e.dead && !e.boss && e.y > -40).length,
    coins: window.__g.pickups.filter(p => p.kind === 'coin').length,
  }));
  check(
    f,
    Math.abs(hyper - 2) < 0.05 && before > 0 && after.alive === 0 && after.coins >= before,
    `각성 2 s (${hyper}); its end bursts ${before} enemies into 골드 (${JSON.stringify(after)})`,
  );
  // 보물상자: bursts into 20 골드
  await g.eval(() => {
    const G = window.__g;
    G.enemies.length = 0;
    G.pickups.length = 0;
    const e = {
      x: 240,
      y: 200,
      hp: 1,
      maxHp: 1,
      type: 0,
      rank: 1,
      chest: true,
      r: 28,
      row: -1,
      dead: false,
      size: 88,
      color: '#fff',
      phase: 0,
      hit: 0,
    };
    G.enemies.push(e);
    G.kill(e);
  });
  const chestCoins = await g.state(() => window.__g.pickups.filter(p => p.kind === 'coin').length);
  check(f, chestCoins === 20, `보물상자 → ${chestCoins} 골드`);
  // an item drops with 3% a kill, picked 자석 4 : 점수 두 배 4 : 듀얼샷 4 : 각성 2
  const picks = await g.eval(() => {
    const out = { hyper: 0, magnet: 0, double: 0, dual: 0 };
    for (let i = 0; i < 1400; i++) out[window.__g.pickItem((i + 0.5) / 1400)]++;
    return out;
  });
  check(
    f,
    picks.magnet === 400 && picks.double === 400 && picks.dual === 400 && picks.hyper === 200,
    `items picked 자석 4 : 점수 두 배 4 : 듀얼샷 4 : 각성 2 (${JSON.stringify(picks)})`,
  );
  // 듀얼샷: two lines of basic shots for 3 s
  const dual = await g.eval(() => {
    const G = window.__g;
    G.pickups.length = 0;
    G.addPickup('dual', G.player.x, G.player.y);
    return null;
  });
  await g.step(2);
  const lines = await g.eval(() => {
    const G = window.__g;
    G.shots.length = 0;
    G.player.fire = 0;
    window.__step(1);
    return { left: G.state.dual, shots: G.shots.filter(s => s.basic).length };
  });
  check(f, lines.left > 2.9 && lines.shots === 2, `듀얼샷: 3 s of two lines (${JSON.stringify(lines)}${dual ?? ''})`);
  // items hang at the top of their pop before they fall; 골드 do not
  await g.eval(() => {
    window.__g.pickups.length = 0;
    window.__g.addPickup('double', 60, 400);
    window.__g.addPickup('coin', 420, 400);
  });
  let hang = 0;
  for (let i = 0; i < 90; i++) {
    await g.step(1);
    const vy = await g.state(() => window.__g.pickups.find(p => p.kind === 'double')?.vy);
    if (vy === 0) hang++;
  }
  check(f, hang >= 24 && hang <= 30, `an item hangs about 0.45 s at the top (${hang} frames)`);
  // 운석: warned 2 s ahead
  const warn = await g.eval(() => {
    window.__g.state.meteorTimer = 0;
    window.__g.hazards.length = 0;
    return null;
  });
  await g.step(1);
  const meteor = await g.state(() => window.__g.hazards.find(h => h.kind === 'meteor')?.warn);
  check(f, warn === null && meteor > 1.9 && meteor <= 2, `운석 warned 2 s ahead (${meteor})`);
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
  await g.page.close();
  return { name: `I seed ${seed}`, failures: f, log: [`descent ${Math.round(v0)} → ${Math.round(v1)} px/s`] };
}

/** J: 장비 and the 정예 적 (docs/equipment-plan.md): worn gear reaches the run through the factors; the 장비 tab
 *  equips and 강화; the 정예 적 takes one per hit, gives a 장비 상자 opened on the result screen. */
async function scenarioJ(browser, seed) {
  const f = [];
  const g = await openGame(file, { browser, seed, roster: false });
  await g.eval(() =>
    window.__g.loadProfile({
      coins: 1000,
      gear: [
        { uid: 1, item: 'cheonggang', grade: 3, plus: 5 },
        { uid: 2, item: 'cheolpo', grade: 1, plus: 0 },
        { uid: 3, item: 'cheonggang', grade: 1, plus: 0 },
      ],
      equipped: { pungun: { robe: 2 } },
      nextUid: 4,
    }),
  );
  // the 장비 sheet of the 영웅 화면: put 은월의 검 ★3 +5 on 루미나 (강화 is off: it is at +5)
  await g.eval(() => {
    document.getElementById('openRoster').click();
    // to 루미나 by the arrows
    for (let k = 0; k < 4 && !/루미나/.test(document.getElementById('heroScreenName').textContent); k++)
      document.querySelector('#heroScreen [data-act="next"]').click();
    document.querySelector('#heroScreen [data-sheet="gear"]').click();
    document.querySelector('#heroScreen [data-slot="weapon"]').click();
    // a piece in the list opens its dialog at once (2026-11-30)
    document.querySelector('#heroScreen [data-gear="1"]').click();
    document.querySelector('[data-action="equip"]').click();
    document.querySelector('[data-action="plus"]').click();
  });
  const tab = await g.eval(() => ({
    worn: JSON.stringify(window.__g.profile.equipped.pungun),
    sum: document.querySelector('#heroScreen .hero-gear-total').textContent,
    plus: document.querySelector('[data-action="confirm-plus"]').disabled,
  }));
  await g.eval(() => document.querySelector('#gearDetail [data-action="close"]').click());
  check(
    f,
    tab.worn === '{"robe":2,"weapon":1}' && /공격력 \+30%/.test(tab.sum) && /최대 체력 \+1/.test(tab.sum) && tab.plus,
    `장비 sheet: worn, the sum of its factors, 강화 off at +5 (${JSON.stringify(tab)})`,
  );
  await g.eval(() => {
    document.querySelector('#heroScreen [data-act="close"]').click();
  });
  // a run: the fighting hero's gear is in the snapshot and in the shots and health
  await g.eval(() => (window.__g.profile.formation = ['pungun']));
  await g.setOut(0);
  await g.step(2);
  await g.seconds(0.5);
  const run = await g.state(() => ({
    shot: window.__g.shots.find(s => s.basic)?.damage,
    hp: window.__g.state.heroHealth.pungun.maxHp,
    other: window.__g.state.heroHealth.venatia.maxHp,
  }));
  check(
    f,
    run.shot === 13 && run.hp === 2 && run.other === 1,
    `gear in the run: attack 13, health 2 (${JSON.stringify(run)})`,
  );
  // the 정예 적: one every run, in step 2 (50%), else 3 (60%), else 4; gear raises the chances
  const steps = await g.eval(() =>
    [
      [[0.4, 0.9, 0.5], 0],
      [[0.6, 0.5, 0.5], 0],
      [[0.6, 0.7, 0.5], 0],
      [[0.6, 0.7, 0.5], 0.15],
    ].map(([r, b]) => window.__g.eliteStep(r, b)),
  );
  check(f, steps.join() === '2,3,4,2', `정예 적 step by rolls: 2, 3, 4, and 2 with +15%p (${steps})`);
  // its distance comes during a 운석 소나기: it waits for the shower to end
  await g.eval(() => {
    const s = window.__g.state;
    s.elite.at = s.distance + 1;
    s.crystals.placed = 6;
    s.showerSteps = [1, 2, 3, 4, 5, 6];
    s.shower = { marked: 5, next: 1e6, left: 1 };
    window.__g.player.inv = 1e6;
  });
  await g.seconds(0.5);
  const waiting = await g.state(() => !window.__g.enemies.some(e => e.elite));
  await g.seconds(0.8);
  const after = await g.state(() => !window.__g.state.shower && window.__g.enemies.some(e => e.elite));
  check(f, waiting && after, `정예 적 waits out a 운석 소나기, then comes (${waiting}, ${after})`);
  // health 60; the test leaves it 20 to catch quickly
  const out = await g.eval(() => {
    const e = window.__g.enemies.find(e => e.elite),
      max = e?.maxHp;
    if (e) e.hp = 20;
    return max;
  });
  let caught = false;
  for (let i = 0; i < 100 && !caught; i++) {
    await g.eval(() => {
      const e = window.__g.enemies.find(e => e.elite);
      if (e) window.__g.player.target = e.x;
    });
    await g.seconds(0.1);
    caught = await g.state(() => window.__g.state.elite.caught);
  }
  const box = await g.state(() => window.__g.state.elite.boxes);
  check(f, out === 60 && caught && box === 1, `정예 적: health 60, caught, one 장비 상자 (${out}, ${caught}, ${box})`);
  await g.eval(() => {
    window.__g.player.inv = 0;
    window.__g.fell();
  });
  await g.seconds(0.3);
  await g.eval(() => window.__g.fell());
  await g.seconds(0.3);
  const result = await g.eval(() => ({
    shown: !document.getElementById('gearSection').classList.contains('hidden'),
    rows: document.querySelectorAll('#gearRows .result-gear-item').length,
    held: window.__g.profile.gear.length,
  }));
  check(
    f,
    result.shown && result.rows === 1 && result.held === 4,
    `the box opens on the result screen (${JSON.stringify(result)})`,
  );
  check(f, g.errors.length === 0, 'no page errors: ' + g.errors.join(' | '));
  await g.page.close();
  return { name: `J seed ${seed}`, failures: f, log: [] };
}

/** Opens the detail popup of the i-th tile on the open collection screen, reads it, and closes it. */
async function detailOf(g, i) {
  await g.eval(i => document.querySelectorAll('#collectionGrid .tile')[i].click(), i);
  const d = await g.eval(() => ({
    open: !document.getElementById('detail').classList.contains('hidden'),
    head: document.querySelector('#detailBody .detail-head')?.textContent ?? '',
    progress: document.querySelector('#detailBody .detail-progress')?.textContent ?? '',
    body: document.getElementById('detailBody').textContent,
    track: [...document.querySelectorAll('#detailBody .detail-track li')].map(li => li.className),
  }));
  await g.eval(() => document.getElementById('detailBack').click());
  return d;
}

const browser = await launch();
const results = [];
results.push(await scenarioA(browser, 0, 101));
results.push(await scenarioA(browser, 3, 102));
results.push(await scenarioB(browser, 303));
results.push(await scenarioC(browser, 404));
results.push(await scenarioD(browser, 505));
results.push(await scenarioE(browser, 606));
results.push(await scenarioF(browser, 707));
results.push(await scenarioG(browser, 808));
results.push(await scenarioH(browser, 909));
results.push(await scenarioI(browser, 1010));
results.push(await scenarioJ(browser, 1111));
await browser.close();

let failed = 0;
for (const r of results) {
  console.log((r.failures.length ? 'FAIL ' : 'ok   ') + r.name);
  for (const l of r.log) console.log('     ' + l);
  for (const m of r.failures) console.log('   ✗ ' + m);
  failed += r.failures.length;
}
console.log(failed ? `${failed} check(s) failed` : 'all e2e checks passed');
process.exit(failed ? 1 : 0);
