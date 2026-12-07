// 연출 공방 명령 (docs/fx-studio-plan.md, docs/workflow.md "연출 공방"). Claude and Codex make an effect's 안 with
// these, show the user the sheets, and record what the user says, until it is confirmed.
//   npm run fx -- list
//   npm run fx -- shot <effect> [--variants A,B|all] [--scenes far,mid,near,crowd] [--views ref,top]
//                               [--current] [--stage 1] [--hero pungun] [--no-build]
//   npm run fx -- gif <effect> <variant>[,<variant>…] [--length 0.9] [--scene far|mid|near|crowd] [--view ref|top] [--slow 4]
//   npm run fx -- set <effect> <variant> name=value ... [--from <variant>]
//   npm run fx -- note <effect> "what the user said" [--by 사용자|Claude|Codex]
//   npm run fx -- status <effect> <시안|검토 중|확정|적용>
//   npm run fx -- confirm <effect> <variant>
//   npm run fx -- doctor                     (no pictures of its own, presets in range, registry valid)
//   npm run fx -- doc                        (docs/fx-catalog.md from the catalog)
// Sheets go to fx-studio/out/ (not in git). The hero, enemies and sky are the game's own (src/fx-studio/studio.ts).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const P = {
  presets: path.join(ROOT, 'src/fx/presets'),
  catalog: path.join(ROOT, 'src/fx/catalog.json'),
  registry: path.join(ROOT, 'src/fx/registry.ts'),
  effects: path.join(ROOT, 'src/fx/effects/index.ts'),
  out: path.join(ROOT, 'fx-studio/out'),
  doc: path.join(ROOT, 'docs/fx-catalog.md'),
};
const MARKS = [0, 17, 33, 67, 100, 150, 200, 300, 450];
const CROWD_MARKS = [0, 150, 300, 500, 800];
const today = () => new Date().toISOString().slice(0, 10);

const args = process.argv.slice(2);
const cmd = args.shift();
const opt = (name, fallback) => {
  const i = args.indexOf('--' + name);
  if (i < 0) return fallback;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const flag = name => {
  const i = args.indexOf('--' + name);
  if (i >= 0) args.splice(i, 1);
  return i >= 0;
};
const readJson = f => JSON.parse(readFileSync(f, 'utf8'));
const writeJson = (f, v) => writeFileSync(f, JSON.stringify(v, null, 2) + '\n');
const preset = id => {
  const f = path.join(P.presets, id + '.json');
  if (!existsSync(f)) fail(`no preset file for ${id} (src/fx/presets/${id}.json)`);
  return readJson(f);
};
const catalog = () => readJson(P.catalog);
function fail(msg) {
  console.error('fx: ' + msg);
  process.exit(1);
}
function registry() {
  const text = readFileSync(P.registry, 'utf8');
  return Object.fromEntries(
    [...text.matchAll(/^\s+(\w+): \{ effect: '([\w-]+)', variant: '([\w-]+)' \},$/gm)].map(m => [
      m[1],
      { effect: m[2], variant: m[3] },
    ]),
  );
}
function writeDoc() {
  const cat = catalog(),
    reg = registry();
  const lines = [
    '# 연출 목록 (연출 공방)',
    '',
    '`npm run fx`가 쓰는 문서다(src/fx/catalog.json에서 만듦). 손으로 고치지 않는다. 도구 사용법: [연출 공방 계획](fx-studio-plan.md), [작업 방식](workflow.md) "연출 공방".',
    '',
    '## 게임이 쓰는 연출',
    '',
    '| 순간 | 연출 | 안 |',
    '|---|---|---|',
    ...Object.entries(reg).map(([m, r]) => `| ${m} | ${r.effect} | ${r.variant} |`),
    '',
    '## 연출',
    '',
  ];
  for (const [id, e] of Object.entries(cat.effects)) {
    const p = existsSync(path.join(P.presets, id + '.json')) ? preset(id) : { params: {}, variants: {} };
    lines.push(
      `### ${id} — ${e.title}`,
      '',
      `- 순간: ${e.moment} · 상태: **${e.status}** · 고른 안: ${e.chosen ?? '없음'}`,
    );
    lines.push(`- 안: ${Object.keys(p.variants).join(', ') || '없음'}`);
    if (Object.keys(p.params).length)
      lines.push(
        `- 조정 항목: ${Object.entries(p.params)
          .map(([k, s]) => `${k}(${s.label})`)
          .join(', ')}`,
      );
    if (e.notes?.length) {
      lines.push('', '기록:', '');
      for (const n of e.notes) lines.push(`- ${n.date} · ${n.by}: ${n.text}`);
    }
    lines.push('');
  }
  writeFileSync(P.doc, lines.join('\n'));
}
function note(effect, by, text) {
  const cat = catalog();
  if (!cat.effects[effect]) fail(`no effect ${effect} in src/fx/catalog.json`);
  (cat.effects[effect].notes ??= []).push({ date: today(), by, text });
  writeJson(P.catalog, cat);
}

async function shot(effect) {
  const p = preset(effect),
    wanted = opt('variants', 'all'),
    variants = wanted === 'all' ? Object.keys(p.variants) : wanted.split(','),
    scenes = opt('scenes', 'far,mid,crowd').split(','),
    views = opt('views', 'ref').split(','),
    stage = Number(opt('stage', '1')),
    hero = opt('hero', ''),
    withCurrent = flag('current'),
    noBuild = flag('no-build');
  for (const v of variants) if (!p.variants[v]) fail(`${effect} has no 안 ${v} (has ${Object.keys(p.variants)})`);
  if (!noBuild)
    execFileSync('npx', ['vite', 'build', '--mode', 'single', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' });
  const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(),
    dirty = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).trim() ? '+수정 중' : '';
  const { chromium } = await import('playwright');
  const { openGame } = await import('../tests/lib/harness.mjs');
  const browser = await chromium.launch();
  const dir = path.join(P.out, effect);
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13);
  const reg = registry()[catalog().effects[effect]?.moment ?? 'kill'];
  const rows = [
    ...(withCurrent ? [{ name: `지금(${reg.effect}:${reg.variant})`, effect: reg.effect, variant: reg.variant }] : []),
    ...variants.map(v => ({ name: v, effect, variant: v })),
  ];
  const written = [];
  try {
    for (const view of views) {
      const g = await openGame(path.join(ROOT, 'dist-single/index.html'), {
        browser,
        seed: 21,
        hash: `&fx&view=${view}`,
      });
      await g.eval(o => window.__fx.boot(o), { stage, hero });
      for (const sc of scenes) {
        for (const row of rows) {
          const params = await g.eval(([e, v]) => window.__fx.variantParams(e, v), [row.effect, row.variant]);
          const at = await g.eval(
            ([s, e, prm]) => window.__fx.scene(s, { effect: e, params: prm }),
            [sc, row.effect, params],
          );
          let t = 0;
          if (sc === 'crowd') {
            for (const m of CROWD_MARKS) {
              await g.eval(ms => window.__fx.step(ms), m - t);
              t = m;
              await g.eval(([lab, r]) => window.__fx.tile(0, 90, 480, 520, 0.6, lab, r), [`${m}ms`, row.name]);
            }
            const ms = await g.eval(() => window.__fx.cost(20));
            console.log(`  ${view} crowd ${row.name}: drawing ${ms.toFixed(2)} ms/frame`);
          } else {
            const side = Math.max(110, Math.min(260, Math.round(at.size * 2.4))),
              scale = side < 200 ? 2 : 1.4;
            for (const m of MARKS) {
              await g.eval(ms => window.__fx.step(ms), m - t);
              t = m;
              await g.eval(
                ([x, y, s, k, lab, r]) => window.__fx.tile(x - s / 2, y - s / 2, s, s, k, lab, r),
                [at.x, at.y, side, scale, m ? `${m}ms` : '직전', row.name],
              );
            }
          }
        }
        const title = `${effect} · ${sc} · ${view === 'ref' ? '원근' : '탑뷰'} · S${stage} · ${sha}${dirty} · ${today()}`;
        const url = await g.eval(tt => window.__fx.sheet(tt), title);
        const file = path.join(dir, `${stamp}-${view}-${sc}.png`);
        writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
        written.push(file);
      }
      if (g.errors.length) console.log('  page errors:', g.errors);
      await g.page.close();
    }
  } finally {
    await browser.close();
  }
  for (const f of written) console.log(path.relative(ROOT, f));
}

/** a GIF of one 안 (or a grid of several, `a,b,c`) at real speed and in slow motion (`--slow`, default ×4), in the scene's game look */
async function gif(effect, variantArg) {
  const p = preset(effect),
    variants = variantArg.split(','),
    grid = variants.length > 1,
    length = Number(opt('length', '0.9')),
    sc = opt('scene', 'far'),
    view = opt('view', 'ref'),
    slow = Number(opt('slow', '4')),
    stage = Number(opt('stage', '1')),
    hero = opt('hero', ''),
    noBuild = flag('no-build');
  for (const v of variants) if (!p.variants[v]) fail(`${effect} has no 안 ${v}`);
  if (!noBuild)
    execFileSync('npx', ['vite', 'build', '--mode', 'single', '--logLevel', 'error'], { cwd: ROOT, stdio: 'inherit' });
  const { chromium } = await import('playwright');
  const { openGame } = await import('../tests/lib/harness.mjs');
  const browser = await chromium.launch();
  const dir = path.join(P.out, effect),
    tmp = path.join(P.out, '.frames');
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13),
    written = [];
  try {
    const g = await openGame(path.join(ROOT, 'dist-single/index.html'), {
      browser,
      seed: 21,
      hash: `&fx&view=${view}`,
    });
    await g.eval(o => window.__fx.boot(o), { stage, hero });
    for (const speed of [1, slow]) {
      rmSync(tmp, { recursive: true, force: true });
      for (const [vi, variant] of variants.entries()) {
        const params = await g.eval(([e, v]) => window.__fx.variantParams(e, v), [effect, variant]);
        const lead = 0.25,
          at = await g.eval(
            ([s, e, prm, l]) => window.__fx.scene(s, { effect: e, params: prm }, l),
            [sc, effect, params, lead],
          ),
          side = sc === 'crowd' ? 480 : Math.max(160, Math.min(360, Math.round(at.size * 4))),
          // (about 360 px wide, 240 in a grid of several 안; the crop kept inside the canvas)
          scale = (sc === 'crowd' ? 0.75 : 360 / side) * (grid ? 2 / 3 : 1),
          box =
            sc === 'crowd'
              ? [0, 60, 480, 560]
              : [
                  Math.max(0, Math.min(480 - side, at.x - side / 2)),
                  Math.max(0, Math.min(800 - side, at.y - side / 2)),
                  side,
                  side,
                ],
          n = Math.ceil(((lead + length) * 1000 * speed) / FRAME_MS),
          vdir = path.join(tmp, 'v' + vi);
        mkdirSync(vdir, { recursive: true });
        for (let i = 0; i < n; i++) {
          const url = await g.eval(([b, k]) => window.__fx.frame(b[0], b[1], b[2], b[3], k), [box, scale]);
          writeFileSync(path.join(vdir, `${String(i).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
          await g.eval(ms => window.__fx.step(ms), FRAME_MS / speed);
        }
      }
      // several 안: one grid GIF, each tile labelled
      let frames = path.join(tmp, 'v0');
      if (grid) {
        frames = path.join(tmp, 'grid');
        execFileSync('python3', ['-I', '-c', GRID_PY, tmp, frames, ...variants], { stdio: 'inherit' });
      }
      const name = grid ? 'grid' : variants[0],
        file = path.join(dir, `${stamp}-${name}-${sc}-${speed === 1 ? '실속도' : 'slow' + speed}.gif`);
      makeGif(frames, file, Math.round(FRAME_MS));
      written.push(file);
    }
    if (g.errors.length) console.log('  page errors:', g.errors);
    await g.page.close();
  } finally {
    await browser.close();
    if (!process.env.FX_KEEP_FRAMES) rmSync(tmp, { recursive: true, force: true });
  }
  for (const f of written) console.log(path.relative(ROOT, f));
}
const FRAME_MS = 1000 / 30;
/** frames → GIF: ffmpeg's palette from the whole clip when it is there, else Pillow with a palette per frame */
function makeGif(dir, out, ms) {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-framerate',
        String(1000 / ms),
        '-i',
        path.join(dir, '%04d.png'),
        '-vf',
        'split[a][b];[a]palettegen=max_colors=256:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
        '-loop',
        '0',
        out,
      ],
      { stdio: 'inherit' },
    );
  } catch {
    execFileSync('python3', ['-I', '-c', GIF_PY, dir, out, String(ms)], { stdio: 'inherit' });
  }
}
const GRID_PY = `
import sys, glob, os
from PIL import Image, ImageDraw
src, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
os.makedirs(out, exist_ok=True)
dirs = [sorted(glob.glob(os.path.join(src, 'v%d' % i, '*.png'))) for i in range(len(names))]
w, h = Image.open(dirs[0][0]).size
cols = min(3, len(names)); rows = (len(names) + cols - 1) // cols
for k in range(min(len(d) for d in dirs)):
    sheet = Image.new('RGB', (cols * (w + 4) - 4, rows * (h + 18)), (24, 20, 30))
    d = ImageDraw.Draw(sheet)
    for i, n in enumerate(names):
        x, y = (i % cols) * (w + 4), (i // cols) * (h + 18)
        sheet.paste(Image.open(dirs[i][k]).convert('RGB'), (x, y + 18))
        d.text((x + 4, y + 3), n, fill=(240, 236, 228))
    sheet.save(os.path.join(out, '%04d.png' % k))
`;
const GIF_PY = `
import sys, glob
from PIL import Image
src, out, ms = sys.argv[1], sys.argv[2], int(sys.argv[3])
frames = [Image.open(f).convert('RGB').quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
          for f in sorted(glob.glob(src + '/*.png'))]
frames[0].save(out, save_all=True, append_images=frames[1:], duration=ms, loop=0)
`;

function set(effect, variant) {
  const f = path.join(P.presets, effect + '.json'),
    p = preset(effect),
    from = opt('from', null);
  const v = (p.variants[variant] ??= from ? { ...p.variants[from] } : {});
  const changes = [];
  for (const a of args) {
    const [k, raw] = a.split('=');
    const spec = p.params[k];
    if (!spec) fail(`${effect} has no number ${k} (has ${Object.keys(p.params)})`);
    const n = Number(raw);
    if (!Number.isFinite(n) || n < spec.min || n > spec.max) fail(`${k}=${raw} is outside ${spec.min}..${spec.max}`);
    v[k] = n;
    changes.push(`${k}=${n}`);
  }
  writeJson(f, p);
  note(effect, 'Claude', `안 ${variant} 조정: ${changes.join(', ') || '(새 안)'}`);
  writeDoc();
  console.log(`${effect} ${variant}: ${changes.join(', ')}`);
}

function confirm(effect, variant) {
  const p = preset(effect),
    cat = catalog();
  if (!p.variants[variant]) fail(`${effect} has no 안 ${variant}`);
  const e = cat.effects[effect];
  if (!e) fail(`no effect ${effect} in the catalog`);
  const text = readFileSync(P.registry, 'utf8'),
    line = new RegExp(`^(\\s+${e.moment}): \\{ effect: '[\\w-]+', variant: '[\\w-]+' \\},$`, 'm');
  if (!line.test(text)) fail(`no line for ${e.moment} in src/fx/registry.ts`);
  writeFileSync(P.registry, text.replace(line, `$1: { effect: '${effect}', variant: '${variant}' },`));
  for (const other of Object.values(cat.effects))
    if (other.moment === e.moment && other !== e && other.status === '적용') other.status = '대체됨';
  e.status = '적용';
  e.chosen = variant;
  writeJson(P.catalog, cat);
  note(effect, 'Claude', `확정: 안 ${variant}를 게임의 ${e.moment}에 등록`);
  writeDoc();
  console.log(`${e.moment} → ${effect} ${variant} (src/fx/registry.ts)`);
}

function doctor() {
  const problems = [];
  // the studio and the effects keep no pictures of their own: the game's loaders give them
  const walk = d =>
    readdirSync(d).flatMap(n => {
      const f = path.join(d, n);
      if (n === 'out' || n === 'node_modules') return [];
      return statSync(f).isDirectory() ? walk(f) : [f];
    });
  for (const d of ['fx-studio', 'src/fx', 'src/fx-studio'])
    for (const f of walk(path.join(ROOT, d))) {
      if (/\.(png|webp|jpe?g|gif)$/i.test(f)) problems.push(`picture inside the studio: ${path.relative(ROOT, f)}`);
      if (/\.(ts|mjs)$/.test(f) && /from '[^']*\.(png|webp|jpe?g)'|assets\/images/.test(readFileSync(f, 'utf8')))
        problems.push(`picture imported directly: ${path.relative(ROOT, f)} (use the game's loaders)`);
    }
  const cat = catalog(),
    listed = readFileSync(P.effects, 'utf8');
  for (const f of readdirSync(P.presets)) {
    const id = f.replace(/\.json$/, ''),
      p = readJson(path.join(P.presets, f));
    if (!cat.effects[id]) problems.push(`${id}: no catalog entry (src/fx/catalog.json)`);
    if (!existsSync(path.join(ROOT, 'src/fx/effects', id + '.ts')))
      problems.push(`${id}: no script src/fx/effects/${id}.ts`);
    if (!listed.includes(`'./${id}'`)) problems.push(`${id}: not listed in src/fx/effects/index.ts`);
    for (const [v, vals] of Object.entries(p.variants))
      for (const [k, n] of Object.entries(vals)) {
        const s = p.params[k];
        if (!s) problems.push(`${id} ${v}: unknown number ${k}`);
        else if (n < s.min || n > s.max) problems.push(`${id} ${v}: ${k}=${n} outside ${s.min}..${s.max}`);
      }
  }
  for (const [m, r] of Object.entries(registry())) {
    const f = path.join(P.presets, r.effect + '.json');
    if (!existsSync(f)) problems.push(`registry ${m}: no effect ${r.effect}`);
    else if (!readJson(f).variants[r.variant]) problems.push(`registry ${m}: ${r.effect} has no 안 ${r.variant}`);
  }
  for (const p of problems) console.log('PROBLEM ' + p);
  console.log(problems.length ? `${problems.length} problem(s)` : 'fx doctor: ok');
  process.exit(problems.length ? 1 : 0);
}

function list() {
  const cat = catalog(),
    reg = registry();
  console.log(
    '게임이 쓰는 연출: ' +
      Object.entries(reg)
        .map(([m, r]) => `${m} → ${r.effect}:${r.variant}`)
        .join(', '),
  );
  for (const [id, e] of Object.entries(cat.effects)) {
    const p = existsSync(path.join(P.presets, id + '.json')) ? preset(id) : { variants: {} };
    console.log(
      `${id} (${e.title}) · ${e.moment} · ${e.status} · 안 ${Object.keys(p.variants).join('/')} · 고른 안 ${e.chosen ?? '-'}`,
    );
    const last = e.notes?.at(-1);
    if (last) console.log(`   마지막 기록 ${last.date} ${last.by}: ${last.text}`);
  }
}

switch (cmd) {
  case 'list':
    list();
    break;
  case 'shot':
    await shot(args.shift() ?? fail('shot <effect>'));
    break;
  case 'gif':
    await gif(args.shift() ?? fail('gif <effect> <variant>'), args.shift() ?? fail('gif <effect> <variant>'));
    break;
  case 'set':
    set(args.shift() ?? fail('set <effect> <variant> k=v'), args.shift() ?? fail('set <effect> <variant> k=v'));
    break;
  case 'note': {
    const by = opt('by', '사용자'),
      effect = args.shift() ?? fail('note <effect> "text"');
    note(effect, by, args.join(' '));
    writeDoc();
    break;
  }
  case 'status': {
    const cat = catalog(),
      effect = args.shift();
    if (!cat.effects[effect]) fail(`no effect ${effect}`);
    cat.effects[effect].status = args.join(' ');
    writeJson(P.catalog, cat);
    writeDoc();
    break;
  }
  case 'confirm':
    confirm(args.shift() ?? fail('confirm <effect> <variant>'), args.shift() ?? fail('confirm <effect> <variant>'));
    break;
  case 'doctor':
    doctor();
    break;
  case 'doc':
    writeDoc();
    break;
  default:
    console.log(
      readFileSync(new URL(import.meta.url), 'utf8')
        .split('\n')
        .slice(0, 13)
        .join('\n'),
    );
}
