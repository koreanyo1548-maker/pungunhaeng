// Strict types, step by step (docs/archive/refactor-audit.md 7단계, 2026-12-04). The whole project is checked with TypeScript's
// strict mode (tsconfig.strict.json); the errors each file has are compared with tests/strict/baseline.json:
//   - a file with more errors than its baseline, or a clean file with any, fails (strictness only goes up);
//   - a file with fewer prints a note: run with --update to lower its baseline.
// `npm run typecheck:strict`. The normal build stays non-strict (tsconfig.json, noImplicitAny on).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const BASELINE = new URL('./baseline.json', import.meta.url);
let out = '';
try {
  out = execFileSync('npx', ['tsc', '--noEmit', '-p', 'tsconfig.strict.json'], { encoding: 'utf8' });
} catch (e) {
  out = e.stdout ?? '';
}
const now = {};
for (const m of out.matchAll(/^(src\/[^(]+)\(\d+,\d+\): error TS\d+/gm)) now[m[1]] = (now[m[1]] ?? 0) + 1;
const total = Object.values(now).reduce((a, b) => a + b, 0);

if (process.argv.includes('--update')) {
  const sorted = Object.fromEntries(Object.entries(now).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(BASELINE, JSON.stringify(sorted, null, 2) + '\n');
  console.log(`baseline written: ${total} strict errors in ${Object.keys(now).length} files`);
  process.exit(0);
}
const base = JSON.parse(readFileSync(BASELINE, 'utf8'));
const worse = Object.entries(now).filter(([f, n]) => n > (base[f] ?? 0));
const better = Object.entries(base).filter(([f, n]) => (now[f] ?? 0) < n);
for (const [f, n] of worse) console.log(`WORSE ${f}: ${base[f] ?? 0} → ${n} strict errors`);
for (const [f, n] of better)
  console.log(`better ${f}: ${n} → ${now[f] ?? 0} (run with --update to lower the baseline)`);
const baseTotal = Object.values(base).reduce((a, b) => a + b, 0);
console.log(`strict errors: ${total} (baseline ${baseTotal})`);
process.exit(worse.length ? 1 : 0);
