// The result screen's moments (2026-12-09 연출 점검, docs/fx-guidelines.md 4장), in order on the frame clock:
//   1. the total counts up fast, ticking, and pops when it lands;
//   2. a new best: "NEW RECORD" is branded onto the score (largest and white on its first frame, the panel jolts);
//      then the 골드 counts up beside its coin;
//   3. the hero's experience bar fills; at each level it flashes, "LEVEL UP" pops and the level number is stamped anew;
//   4. when the hero went up a level, a toast shows how far: the levels and the 공격력 before and after (2026-12-10
//      사용자: "레벨업 되면 별도 토스트 뜨면서 영웅 능력치가 얼마나 상승되었나 보여주면 좋겠어").
// Only what is shown: the numbers are already settled (app/flow.ts end). Movement reduced: everything at its end at once.
import { G } from '../core/context';
import { $, reduced } from '../core/dom';
import { fmt } from '../core/math';
import { boom, chime, tone } from '../core/audio';
import { expToNext } from '../data/growth';
import { attackAt } from '../data/tune';

export interface ResultShow {
  score: number;
  /** 골드 banked (the boss and 기준 점수 bonuses are in it) */
  gold: number;
  record: boolean;
  hero: { name: string; gained: number; from: { level: number; exp: number }; to: { level: number; exp: number } };
  /** the hero's level cap now (a full bar at the cap) */
  cap: number;
}

/** restart a CSS animation class */
function replay(el: Element, cls: string) {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}
/** steps run one after another on the frame clock while the result is up */
type Step = (t: number) => boolean;
function run(steps: Step[]) {
  let i = 0,
    begun = -1;
  const tick = (now: number) => {
    if (G.mode !== 'result' || i >= steps.length) return;
    if (begun < 0) begun = now;
    if (steps[i]((now - begun) / 1000)) {
      i++;
      begun = -1;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
const wait =
  (s: number): Step =>
  t =>
    t >= s;
const once =
  (f: () => void): Step =>
  () => {
    f();
    return true;
  };

/** the level-up toast: the hero, the levels and every stat a level raises (now only 공격력), before → after */
function levelToast(r: ResultShow, show: boolean) {
  const el = $('levelToast'),
    { from, to } = r.hero;
  el.classList.remove('show');
  if (!show || to.level <= from.level) return;
  const a = attackAt(from.level),
    b = attackAt(to.level);
  el.innerHTML = `<em>LEVEL UP</em><b>${r.hero.name} Lv ${from.level} → ${to.level}</b><span class="stat">공격력 <s>${a}</s> → <strong>${b}</strong> <small>+${b - a}</small></span>`;
  replay(el, 'show');
}

export function playResult(r: ResultShow) {
  const score = $('finalScore'),
    gold = $('bankedCoins'),
    stamp = $('newRecord'),
    card = $('resultLevel'),
    lv = $('resultLv'),
    fill = $('resultExpFill'),
    up = $('resultLvUp');
  $('resultHeroName').textContent = r.hero.name;
  $('resultExpGain').textContent = r.hero.gained > 0 ? `+${fmt(r.hero.gained)} EXP` : '';
  stamp.classList.remove('stamped');
  up.classList.remove('show');
  levelToast(r, false);
  card.classList.remove('max');
  const frac = (level: number, exp: number) => (level >= r.cap ? 1 : Math.min(1, exp / expToNext(level)));
  const showLevel = (level: number, f: number) => {
    lv.textContent = `Lv ${level}`;
    fill.style.width = f * 100 + '%';
    card.classList.toggle('max', level >= r.cap);
  };
  if (reduced) {
    score.textContent = fmt(r.score);
    gold.textContent = fmt(r.gold);
    if (r.record) stamp.classList.add('stamped');
    showLevel(r.hero.to.level, frac(r.hero.to.level, r.hero.to.exp));
    if (r.hero.to.level > r.hero.from.level) up.classList.add('show');
    levelToast(r, r.hero.gained > 0);
    return;
  }
  score.textContent = '0';
  gold.textContent = '0';
  showLevel(r.hero.from.level, frac(r.hero.from.level, r.hero.from.exp));

  const steps: Step[] = [wait(0.28)];
  // 1. the total: 0.6 s, fast at first, ticking every few frames
  let lastTick = -1;
  steps.push(t => {
    const k = Math.min(1, t / 0.6);
    score.textContent = fmt(Math.round(r.score * (1 - (1 - k) ** 2.2)));
    if (k < 1 && t - lastTick > 0.045) {
      lastTick = t;
      tone(1300 + k * 900, 0.025, 'square', 0.025);
    }
    if (k >= 1) {
      replay(score, 'landed');
      tone(880, 0.12, 'triangle', 0.08, 1320);
    }
    return k >= 1;
  });
  // 2. a new best is branded on
  if (r.record)
    steps.push(
      wait(0.12),
      once(() => {
        stamp.classList.add('stamped');
        replay($('result').querySelector('.panel'), 'jolt');
        boom(true);
      }),
      wait(0.35),
    );
  // the 골드 counts up as fast, its coin jumping as it lands
  steps.push(t => {
    const k = Math.min(1, t / 0.4);
    gold.textContent = fmt(Math.round(r.gold * (1 - (1 - k) ** 2)));
    if (k >= 1) {
      replay(gold.closest('.result-gold') ?? gold, 'landed');
      if (r.gold > 0) tone(1560, 0.1, 'triangle', 0.07, 2100);
    }
    return k >= 1;
  });
  // 3. the experience bar, level by level
  let level = r.hero.from.level,
    from = frac(level, r.hero.from.exp);
  const segment = (to: number, levelUp: boolean): Step => {
    let dur = 0;
    return t => {
      // (its length from where the bar is when it starts: a longer fill takes a little longer)
      dur ||= 0.25 + 0.35 * Math.max(0.15, to - from);
      const k = Math.min(1, t / dur),
        e = 1 - (1 - k) ** 2;
      fill.style.width = (from + (to - from) * e) * 100 + '%';
      if (k < 1) return false;
      if (levelUp) {
        level++;
        from = 0;
        showLevel(level, level >= r.cap ? 1 : 0);
        replay(lv, 'stamp');
        replay(card, 'flash');
        up.classList.remove('show');
        replay(up, 'show');
        chime();
      } else from = to;
      return true;
    };
  };
  if (r.hero.gained > 0) {
    steps.push(wait(0.15));
    while (level < r.hero.to.level) {
      steps.push(segment(1, true));
      // (the levels are counted where the segment ends; plan the next one from the level it will be)
      level++;
    }
    level = r.hero.from.level;
    const last = frac(r.hero.to.level, r.hero.to.exp);
    if (r.hero.to.level < r.cap) steps.push(segment(last, false));
    steps.push(once(() => levelToast(r, true)));
  }
  run(steps);
}
