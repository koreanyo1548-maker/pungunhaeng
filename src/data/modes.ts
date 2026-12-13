// Modes (2026-12-09, docs/raid-mode.md). The stage mode is the main one; 요격전 is a second mode on the same run
// skeleton (flight → boss, 권능 결정체, 정예 적, 운석, the result). 사용자: "적이 탄도 쏘고 편대로 움직이고", "밸런스는 S1과
// 동일하게 하고 운석도 사용", "이 모드가 돌파석이 나오는 모드가 될 거야", open from the start; 골드 and experience as a
// stage gives. Its numbers are first values, set by the user's play.
import type { StoneKind } from './growth';

export type ModeId = 'stage' | 'raid' | 'rift' | 'aim';
export const MODE_IDS: readonly ModeId[] = ['stage', 'raid', 'rift', 'aim'];

export const RAID = {
  name: '요격전',
  /** the stage whose numbers it plays with (enemy health and tiers, length, speed, 운석, the boss): S1 */
  stage: 1,
  /** 돌파석 for beating its boss (every time); none when the run is lost */
  stones: [
    { stone: 'low', n: 3 },
    { stone: 'high', n: 1 },
  ] as { stone: StoneKind; n: number }[],
  /** the formations a wave flies in; `from`: the share of the stage after which it can come */
  formations: [
    { kind: 'v', from: 0, weight: 3 },
    { kind: 'sweep', from: 0, weight: 3 },
    { kind: 'snake', from: 0.15, weight: 2 },
    { kind: 'dive', from: 0.3, weight: 2 },
  ] as const,
  /** a wave's shooters (how many: RAID.rhythm): the seconds before each fires once (from when it is in range),
   *  where it may fire (from y `from` until `clear` px before the hero's line), how much faster than the rows the
   *  shot comes, the most it turns sideways (px/s), and its radius */
  gun: { delay: [0.15, 0.9], from: 20, clear: 300, speed: 260, maxVx: 240, r: 11 },
  /** the 정예 적 fires a fan of `n` shots `spread` px apart at the hero every `every` seconds while it is in range */
  eliteGun: { every: 2.4, n: 3, spread: 70, first: 1.2 },
  /** the run's rhythm (2026-12-12, docs/raid-mode.md; from a Survivor Ace play video, 사용자: "둘 다 해보자"): the
   *  stage is cut by its progress into roles, so the pressure rises and falls instead of only hardening. From `from`
   *  on, rows come `gap` times the stage's row gap apart; `shooters` bats of a row fire `shots` times each; its slots
   *  are the ladder's tiers (`step`), all one tier up (`strong`), or `fodder` (RAID.fodder by the tier step: they
   *  burst in a shot or two, so a crowd feels like sweeping); `kinds` limits its formations; `banner` warns of it.
   *  (2026-12-12 사용자: "적의 수가 적어서 쉬운 편이야. 도파민도 적고": rows 25% closer but the wall's, a shooter
   *  more in 혼합 · 사수 · 숨 고르기) */
  rhythm: [
    { from: 0, name: '혼합', gap: 0.75, shooters: 3, shots: 1, tiers: 'step' },
    { from: 1 / 6, name: '물량', gap: 0.5, shooters: 0, shots: 1, tiers: 'fodder' },
    { from: 2 / 6, name: '사수', gap: 1.65, shooters: 4, shots: 2, tiers: 'step' },
    { from: 3 / 6, name: '중장', gap: 1.35, shooters: 1, shots: 1, tiers: 'strong' },
    { from: 4 / 6, name: '물량·사수', gap: 0.6, shooters: 1, shots: 1, tiers: 'fodder' },
    { from: 5 / 6, name: '숨 고르기', gap: 1.65, shooters: 3, shots: 2, tiers: 'strong' },
    { from: 0.95, name: '벽', gap: 0.38, shooters: 0, shots: 1, tiers: 'fodder', kinds: ['sweep'], banner: true },
  ] as RaidRole[],
  /** a fodder slot's tier in each tier step (1 to 6) */
  fodder: [1, 1, 1, 2, 2, 2],
  /** a shooter that fires more than once: seconds between its shots */
  refire: 0.6,
};
export type FormationKind = (typeof RAID.formations)[number]['kind'];
/** a stretch of 요격전's rhythm (RAID.rhythm) */
export interface RaidRole {
  from: number;
  name: string;
  gap: number;
  shooters: number;
  shots: number;
  tiers: 'step' | 'strong' | 'fodder';
  kinds?: ('v' | 'sweep' | 'snake' | 'dive')[];
  banner?: boolean;
}

// 균열 (2026-12-10, docs/rift-mode.md): the roguelike mode. 사용자: "찐 로그라이크로 정예적이랑 일반적, 요격전을 활용",
// "영웅 레벨과 장비는 반영하지 않고", 체력은 1, "웨이브는 시간 제한 ... 시간 제한이 끝나면 화면 위쪽에서 움직이다가 편대
// 움직임으로 영웅쪽으로 내려오고 지나가는 거지", "버프 적 능력은 그냥 판내 영구성장", "적도 점점 많아지고 탄막도 더 자주",
// "보스도 그만큼 세고", 보상은 클리어하면 영웅 조각 1개. Every number is a first value, set by the user's play.
/** what a buff carrier gives when it is killed, for the rest of the run: 공격력 added, 공격력 multiplied, 공격 속도
 *  added (in shares of the base: 0.15 is +15%) */
export type RiftBuffKind = 'atkAdd' | 'atkMul' | 'rateAdd';
export interface RiftBuff {
  kind: RiftBuffKind;
  value: number;
}
/** a wave's formation: a block sliding side to side, a V swaying, a ring turning */
export type SwarmKind = 'block' | 'v' | 'ring';
export const RIFT = {
  name: '균열',
  /** the stage whose sky, boss (안식의 모르나) and boss patterns it uses */
  stage: 1,
  waves: 10,
  /** seconds a wave hovers before it charges */
  waveTime: 20,
  /** seconds before the first wave (the banner), and between waves (the 권능 choice opens in it) */
  firstGap: 2.2,
  gap: 1.4,
  /** how large its enemies are drawn and touched, against a stage's bat */
  look: 0.6,
  /** enemies in wave w (15 → 40; 2026-12-12 사용자 "탄막이나 적의 수가 적어서 쉬운 편이야": was 10 → 28) */
  count: (w: number) => Math.min(40, 12 + 3 * w),
  /** how the enemies keep up with the hero's buffs (2026-12-11 사용자: "적의 성능이 늘어나는 것도 버프에 비례해서
   *  올라가야해", "105% 따라오게 해. 적 공격도 버프에 묶어"). When a wave comes, the buffs have made the hero's 전투력
   *  G times what it was (1 with none); the wave is made 1 + follow × (G − 1) times as strong (its `scale`): a buff the
   *  hero takes counts against the wave it is taken in at once, and the next wave has caught up with it and 5% more. */
  follow: 1.05,
  /** a common enemy's health on wave w: `hits(w)` basic shots of the hero without buffs (1.5 → 4.2), times the wave's
   *  scale; a `tough` share of them has `mult` times as much */
  hits: (w: number) => 1.5 + 0.3 * (w - 1),
  tough: { share: 0.25, mult: 2.5 },
  /** 정예 waves: one 정예 at the back of the formation, `health` times a common enemy's; killing it gives `buff` */
  champion: { waves: [3, 6, 9], health: 14, look: 1.2, buff: { kind: 'atkMul', value: 1.5 } as RiftBuff },
  /** buff carriers in wave w (2 → 5); they stand where it is dangerous to reach (the back of the formation and its
   *  ends), and each flees off the top `flee.after` s into the wave (plus up to `flee.spread` s), unless killed first */
  carriers: (w: number) => 2 + Math.floor(w / 3),
  flee: { after: 6, spread: 3, speed: 240 },
  /** the buffs a carrier may hold: weight, the first wave it comes on, its value on wave w. Only the attack and its
   *  speed: buffs that changed the shot (갈래, 관통, 탄 크기) were taken out the day after (2026-12-11 사용자: "막
   *  여러갈래로 기본탄이 쏴져. 원래 그런 기능은 없었어 ... 게임이 안된다") */
  // (multiplied buffs are few: a run that takes every buff grows about 80 → 20,000 전투력)
  buffs: [
    { kind: 'atkAdd', weight: 6, from: 1, value: (w: number) => 2 + w },
    { kind: 'rateAdd', weight: 3, from: 1, value: () => 0.15 },
    { kind: 'atkMul', weight: 1, from: 3, value: () => 1.2 },
    { kind: 'rateAdd', weight: 1, from: 5, value: () => 0.5 },
  ] as { kind: RiftBuffKind; weight: number; from: number; value: (w: number) => number }[],
  /** the wave's attack keeps up with the buffs too: every time its scale doubles, the gaps between its shots and dives
   *  (and the 정예's fans) are `per` as long and the charge `1 / per` as fast, down to `floor` of them */
  threat: { per: 0.88, floor: 0.4 },
  /** while it hovers, one of the wave fires an aimed shot every `every(w)` s (1.35 → 0.35, was 1.75 → 0.45; with the threat, never
   *  under `min`), a fan of `fan` from wave `fanFrom`; the 정예 a fan every `championEvery` s; shots come `speed` px/s */
  gun: {
    every: (w: number) => Math.max(0.35, 1.5 - 0.15 * w),
    min: 0.3,
    speed: 300,
    fanFrom: 3,
    championEvery: 2.2,
    fan: 3,
    spread: 70,
  },
  /** from wave `from`, one of the wave (two from wave `twoFrom`) breaks off every `every(w)` s (3.25 → 1.5; with the
   *  threat, never under `min`): it shakes
   *  for `windup` s, then dives at where the hero is at `speed(w)` px/s and is gone past the bottom */
  dive: {
    from: 2,
    twoFrom: 7,
    every: (w: number) => Math.max(1.5, 3.75 - 0.25 * w),
    min: 0.9,
    windup: 0.45,
    speed: (w: number) => 320 + 15 * w,
  },
  /** the charge: the formation comes down at `speed(w)` px/s (250 → 430), bending toward where the hero was */
  charge: { speed: (w: number) => 230 + 20 * w },
  /** attack speed counts up to this many times the base; past it, the rest adds to the damage */
  rateCap: 3,
  /** the boss's health: `bossSeconds` of the hero's basic attack without buffs (8 shots a second), times the scale
   *  of the buffs when it comes (the S1 boss is 30 s, 2,400) */
  bossSeconds: 40,
};

// 조준전 (2026-12-11, docs/aim-mode.md): the hero seen large from behind, standing still; the player moves an aim
// point over the sky (drag or keys) and the basic shots fly from the hero to it, in depth. Formations of bats come
// from far away toward the hero, some fire shots that can be shot down, divers break off; then the boss. 사용자: "영웅
// 가운데 크게 뒤통수로 보이잖아 ... 공격은 에임을 상하 좌우로 조정하고 적도 그렇게 오는 걸로", "영웅은 안 움직이고 발사체가
// 조준점에 잘 연결되서 날아가도록", "조준은 직접 하되 보조를 온/오프", "체력 게이지를 하나 만들자" (over the hero's head),
// rewards as 요격전's. The camera and the hero's size are the approved mockup's. Every number is a first value, set by
// the user's play.
/** a 조준전 formation: a V, a line crossing, a turning ring, a weaving file, a line that dives one by one */
export type AimFormation = 'v' | 'sweep' | 'ring' | 'snake' | 'dive';
/** a 조준전 wave's role (AIM.rhythm) */
export type AimRoleId = 'mixed' | 'swarm' | 'gun' | 'heavy' | 'wall';
export interface AimRole {
  name: string;
  count: (w: number) => number;
  lines?: number;
  lineGap?: number;
  tier: number;
  shooters: (w: number) => number;
  pace: number;
  time: number;
  kinds?: AimFormation[];
  banner?: boolean;
}
export const AIM = {
  name: '조준전',
  /** the stage whose numbers it plays with (enemy health by tier, the boss 안식의 모르나): S1 */
  stage: 1,
  /** 돌파석 for beating its boss, as 요격전's */
  stones: RAID.stones,
  /** the camera (world units: 1 is about a bat's span): the screen distance `f` (px), the horizon's line on the
   *  screen, and the camera's height above the hero's feet line */
  camera: { f: 420, horizon: 380, height: 1.2 },
  /** the hero: how far in front of the camera it stands (its plane: what reaches it hits it), how large it is drawn
   *  (px) and its picture's top on the screen; `body` is where enemy shots aim (its chest) */
  hero: { z: 1.5, size: 330, top: 492, body: { x: 0, h: 0.3 } },
  /** where each hero's shots start (its staff, its bell…), across and up, in the hero's plane */
  // (2026-12-12: 베나티아's hand mirror, 로잘리아's back between her hair bow and the moth wings)
  muzzle: { pungun: { x: 0.304, h: 0.468 }, rosalia: { x: 0, h: 0.4 }, venatia: { x: 0.234, h: 0.432 } } as Record<
    string,
    { x: number; h: number }
  >,
  /** the hero's health (its gauge over its head) and what takes it: an enemy shot, an enemy reaching the hero, a diver,
   *  the 정예's touch, the boss's shot and its charge */
  health: 1000,
  /** 2026-12-12 (the rhythm, docs/aim-mode.md): a hit is to be feared, the health a resource of the whole run (orb
   *  60 → 100, a bat reaching the hero 90 → 120; a fodder bat's touch `fodder`). Set on paper for 루미나 Lv1 (every
   *  wave's work under what can be done before its bats arrive, the wall about even); the user's play decides. */
  damage: { orb: 100, contact: 120, fodder: 40, dive: 250, champion: 300, bossOrb: 150, charge: 300 },
  /** the basic shot: speed (units/s), radius, how far it goes when it is aimed at nothing */
  shot: { speed: 70, r: 0.25, far: 45 },
  /** the aim point: drag (screen px per px dragged), keys (px/s) and where it can go */
  reticle: { drag: 1.25, keys: 560, x: [24, 456], y: [70, 610] },
  /** 조준 보조 (on/off in the run, kept in the profile): the aim point is pulled toward the nearest enemy within
   *  `reach` px of it, at `pull` (a second; `dragPull` while the player drags) */
  assist: { reach: 120, pull: 9, dragPull: 3 },
  /** how large a bat is drawn (units; its hit radius is `r`) */
  look: 1.9,
  r: 0.7,
  /** how far from the middle a bat's edge may go: the gallery's pillar lines (their inner face, render/aim-gallery.ts
   *  GALLERY.half − pillarW·(pillarIn + 0.4)); the formations fly between them */
  lane: 4.4,
  /** enemies come from `spawnZ` and hit the hero when they reach `hitZ`; nearer than `bendZ` they bend toward it */
  spawnZ: 26,
  hitZ: 2.2,
  bendZ: 9,
  waves: 10,
  /** seconds before the first wave and the most between waves (times the role's `time`); when the field is clear
   *  the next comes after `rest` s at most (a breath between waves) */
  first: 1.6,
  every: (w: number) => Math.max(3.5, 6 - 0.3 * w),
  rest: 1.8,
  /** the wave's tier on S1's health ladder (1 → 4, before its role's `tier`) and how fast it comes (units/s, at most 6) */
  tier: (w: number) => Math.min(4, 1 + Math.floor((w - 1) / 2)),
  speed: (w: number) => Math.min(6, 4 + 0.3 * w),
  /** each wave's role (2026-12-12, from a Survivor Ace play video, 사용자: "둘 다 해보자"): the pressure changes its
   *  shape from wave to wave (a crowd, shots, tough bats) and rises to a wall before the last wave and the boss.
   *  (2026-12-12 사용자: "적 개체수가 적어서 빵빵 터트리는 맛이 없는 느낌": about twice the bats, mostly fodder; a
   *  formation keeps to about six, so that within the gallery they do not pile up, and more come as more lines) */
  rhythm: ['mixed', 'swarm', 'gun', 'heavy', 'mixed', 'swarm', 'gun', 'heavy', 'wall', 'mixed'] as AimRoleId[],
  /** a role: its bats (`count`, in `lines` lines `lineGap` deep apart), tiers above the wave's (`tier`; fodder bats
   *  burst in one shot), shooters, its speed and time against the wave's, its formations, a banner */
  roles: {
    mixed: {
      name: '혼합',
      count: (w: number) => Math.min(6, 4 + Math.floor(w / 2)),
      lines: 2,
      lineGap: 6,
      tier: 0,
      shooters: (w: number) => 1 + Math.floor(w / 3),
      pace: 1,
      time: 1,
    },
    swarm: {
      name: '물량',
      count: (w: number) => 7 + Math.floor(w / 2),
      lines: 2,
      lineGap: 6,
      tier: -9,
      shooters: () => 1,
      pace: 0.8,
      time: 1.3,
      kinds: ['v', 'sweep', 'ring'],
    },
    gun: {
      name: '사수',
      count: () => 5,
      lines: 2,
      lineGap: 6,
      tier: -1,
      shooters: () => 4,
      pace: 0.7,
      time: 1,
      kinds: ['v', 'sweep', 'ring'],
    },
    heavy: {
      name: '중장',
      count: () => 6,
      tier: 1,
      shooters: () => 1,
      pace: 0.7,
      time: 1.2,
      kinds: ['v', 'sweep', 'snake'],
    },
    wall: {
      name: '벽',
      count: () => 6,
      lines: 6,
      lineGap: 8,
      tier: -9,
      shooters: () => 0,
      pace: 1,
      time: 1.8,
      kinds: ['sweep'],
      banner: true,
    },
  } as Record<AimRoleId, AimRole>,
  /** the formations, by weight, open from wave `from` */
  formations: [
    { kind: 'v', from: 1, weight: 3 },
    { kind: 'sweep', from: 1, weight: 3 },
    { kind: 'ring', from: 2, weight: 2 },
    { kind: 'snake', from: 3, weight: 2 },
    { kind: 'dive', from: 4, weight: 2 },
  ] as { kind: AimFormation; from: number; weight: number }[],
  /** shooters in wave w (1 → 4): each fires one shot at the hero after `delay` s (while between `from` and `until`
   *  deep), glowing `charge` s before; the shot comes `speed` units/s, `r` large; one basic shot breaks it */
  gun: {
    shooters: (w: number) => 1 + Math.floor(w / 3),
    delay: [0.6, 2.4],
    from: 24,
    until: 7,
    charge: 0.4,
    speed: 14,
    r: 0.2,
  },
  /** a dive line holds `hold` s far away, then one after another (`gap` s apart) shakes `windup` s and dives */
  dive: { at: 17, hold: 1.2, gap: 0.8, windup: 0.5, speed: 17 },
  /** 정예 waves: one large bat at the front, `health` times a bat's, coming at `pace` of the wave's speed, firing a fan
   *  of `fan` shots every `every` s */
  champion: { waves: [5, 10], health: 8, look: 2.2, pace: 0.45, every: 2.6, fan: 3, spread: 0.9 },
  /** the boss: `seconds` of the reference basic attack (8 a second at 10) to beat, where it stands, how large; its
   *  attacks in turn, `gap` s apart: a fan of shots, a rain of shots one by one, bats called, a charge. The charge
   *  is broken (빈틈, damage × `exposed`) when `breakShare` of its health is dealt while it winds up */
  boss: {
    /** 2026-12-12: 45 → 25 (Survivor Ace's boss fell in about 21 s) */
    seconds: 25,
    z: 15,
    look: 7,
    gap: 2.4,
    fan: 5,
    rain: 6,
    rainGap: 0.18,
    summon: 5,
    windup: 1.6,
    breakShare: 0.05,
    exposed: 1.6,
    exposedSeconds: 2.4,
    chargeSeconds: 0.45,
  },
};
