import type { Meta, HeroId } from '../data/meta';
import type { SkillId } from '../data/skills';
import type { AimFormation, FormationKind, ModeId, RiftBuff, SwarmKind } from '../data/modes';
/** a 권능 held in a run (data/skills.ts) */
export interface SkillInstance {
  id: SkillId;
  /** 1 to SKILL_LEVEL_MAX */
  level: number;
  ready?: number;
  flash?: number;
  /** 춤추는 칼날: seconds fought since it was learned (systems/skill-state.ts EOGEOM_CYCLE) */
  clock?: number;
  /** 그림자 분신: the game time its clones go away */
  until?: number;
  /** 춤추는 칼날: the swords' angle */
  angle?: number;
}
export interface HeroHealth {
  hp: number;
  maxHp: number;
  fallen: boolean;
}
export interface RunState {
  heroHealth: Record<HeroId, HeroHealth>;
  score: number;
  distance: number;
  coins: number;
  kills: number;
  bombs: number;
  hyper: number;
  /** seconds left of the 자석 item: 골드 are pulled in (BASELINE.magnet) */
  magnet: number;
  /** seconds left of the 점수 두 배 item */
  double: number;
  /** seconds left of the 듀얼샷 item (two lines of basic shots) */
  dual: number;
  /** 필살기 타임 스톱 (data/blasts.ts): seconds left of enemies, 운석 and the boss standing still */
  timeStop: number;
  /** 필살기 유도 다발: seconds left, the time to the next sword, and swords fired (they alternate sides) */
  volley: number;
  volleyTimer: number;
  volleyCount?: number;
  hyperDrops: number;
  drops: { hyper: number; magnet: number; double: number; dual: number; chest: number };
  combo: number;
  comboTimer: number;
  /** the mode of the run (data/modes.ts); the stage mode when not given */
  mode?: ModeId;
  stage: number;
  stageTime: number;
  phase: string;
  phaseTimer: number;
  rowTimer: number;
  /** 요격전: the last rhythm stretch whose banner was shown (systems/raid.ts) */
  raidBanner?: string;
  meteorTimer: number;
  /** a 운석 소나기 running (systems/shower.ts): 운석 marked so far, seconds to the next mark, seconds until rows */
  shower?: { marked: number; next: number; left: number };
  /** the tier steps whose end has had its 운석 소나기 */
  showerSteps: number[];
  /** the 정예 적 of this run (systems/elite.ts): the distance it comes at (one every run), whether it is out and
   *  caught, the 장비 상자 won, and the box flying to the hero */
  elite?: { at: number; out: boolean; caught: boolean; boxes: number; fly?: { x: number; y: number; t: number } };
  elapsed: number;
  cleared: number;
  trailTimer: number;
  stepTimer: number;
  ghostTimer: number;
  runPhase: number;
  jumpPhase: number;
  grazes: number;
  blasting: boolean;
  spearTimer: number;
  victory: boolean;
  /** 매설영: the fraction of a coin carried between kills */
  coinFrac?: number;
  lastHurt: number;
  spent: number;
  /** the 권능 held (data/skills.ts) */
  skills: SkillInstance[];
  /** the one hero of the run (2026-11: no more party of two, 편대 비행 was removed) */
  hero: HeroId;
  meta: Meta;
  baseScore: number;
  /** 권능 결정체 (systems/crystal.ts): placed so far (of BASELINE.crystal.count), taken, and taken but not yet chosen */
  crystals: { placed: number; got: number; pending: number; wait?: number };
  /** 권능 chosen so far this run */
  resonances: number;
  stats?: Record<string, number>;
  /** 균열 (systems/rift.ts) */
  rift?: RiftState;
  /** 조준전's run (systems/aim.ts) */
  aim?: AimState;
  lastStepDir?: number;
  lastStepTime?: number;
  lastGraze?: number;
}
export interface Player {
  x: number;
  y: number;
  target: number;
  targetY: number;
  hp: number;
  maxHp: number;
  inv: number;
  fire: number;
  tilt: number;
  muzzle: number;
  step: number;
  stepDir: number;
  swing: number;
  swingCount: number;
}
export interface Shot {
  x: number;
  y: number;
  prevY: number;
  vx: number;
  damage: number;
  r: number;
  kind: string;
  phase: number;
  art?: string;
  skill?: string;
  basic?: boolean;
  color?: string;
  pierce?: boolean;
  w?: number;
  vy?: number;
  homing?: boolean;
  /** enemies a basic shot still passes through (목청완) */
  pierceLeft?: number;
  /** the shot erases the first hazard it touches (은침 ★5) */
  erase?: boolean;
  hits?: Set<Foe>;
  dead?: boolean;
}
export interface Enemy {
  /** the width it is drawn at, when not `size` (bats: one size), for its face in the perspective view (systems/plane.ts) */
  face?: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  type: number;
  size: number;
  r: number;
  phase: number;
  hit: number;
  dead: boolean;
  baseX?: number;
  rank?: number;
  /** tier 1 to 6 on the ladder (rank = tier − 1; systems/ladder.ts) */
  tier?: number;
  /** a 보물상자: bursts into 골드 */
  chest?: boolean;
  rock?: boolean;
  color?: string;
  row?: number;
  weak?: boolean;
  shape?: number[];
  /** the boss is a Boss (below) */
  boss?: false;
  /** seconds on its path (the 정예 적, systems/elite.ts) */
  timer?: number;
  recoil?: number;
  orbHit?: number;
  grazed?: boolean;
  lastImpact?: number;
  /** a 정예 적 (systems/elite.ts): every hit takes 1 */
  elite?: boolean;
  /** it carries a 권능 결정체 (systems/crystal.ts): killing it gives the crystal */
  crystal?: boolean;
  /** 요격전 (systems/raid.ts): the formation it flies in, and its shot */
  fly?: Flight;
  /** 요격전's 정예 적: seconds to its next fan of shots */
  shotIn?: number;
  /** 균열 (systems/rift.ts): its place in the wave's formation, the buff it gives when killed, how large it is drawn
   *  and touched against a stage's bat, and whether it is the wave's 정예 */
  swarm?: { ox: number; oy: number; a?: number; rad?: number };
  buff?: RiftBuff;
  look?: number;
  champion?: boolean;
  /** 균열 buff carrier: seconds before it flees, then fleeing off the top */
  flee?: number;
  fleeing?: boolean;
  /** 균열: broken off its formation to dive at the hero (`t`: the shake before it goes; `tx`: where it bends to) */
  dive?: { t: number; tx?: number };
}
/** 균열's run (systems/rift.ts) */
export interface RiftState {
  /** the wave on now (0 before the first) */
  wave: number;
  /** gap: between waves; fight: the wave hovers; charge: it comes down; boss: the waves are over */
  state: 'gap' | 'fight' | 'charge' | 'boss';
  /** gap: seconds to the next wave; fight: seconds left before the charge */
  timer: number;
  /** waves got through */
  cleared: number;
  /** the buffs taken: attack added, attack times, attack speed times */
  add: number;
  mul: number;
  rate: number;
  /** how many times as strong the wave on now is made, for the buffs taken before it (data/modes.ts RIFT.follow) */
  scale: number;
  /** seconds to the wave's next shot, and to its next dive */
  shotIn: number;
  diveIn: number;
  /** the formation's centre and clock, how far its places reach to a side (px), and where it bends to in the charge */
  form: { kind: SwarmKind; t: number; cx: number; cy: number; dir: number; half: number; tx?: number };
}
/** an enemy's way through a 요격전 wave (systems/raid.ts) */
export interface Flight {
  kind: FormationKind;
  /** seconds since the wave came */
  t: number;
  /** its place in the wave (0 to 4) and the side the wave leans to (−1 or 1) */
  i: number;
  dir: number;
  /** where it started across */
  x0: number;
  /** a shooter: seconds left before it fires its next shot (counted while in range), and how many more after it */
  gun?: number;
  guns?: number;
  /** a 급강하 (dive) wave: the x it dives at, once it has started */
  tx?: number;
}
/** what the boss is doing (entities/boss.ts) */
export type BossAction = 'enter' | 'telegraph' | 'attack' | 'recover' | 'return';
/** its attacks, in the order its stage lists them (data/stages.ts `patterns`) */
export type BossPattern = 'fan' | 'lanes' | 'dive' | 'rockfall';
/** the boss of a stage (entities/boss.ts): an enemy with its own attack cycle (2026-12-04: its fields were on every
 *  enemy before) */
export interface Boss extends Omit<Enemy, 'boss'> {
  boss: true;
  action: BossAction;
  timer: number;
  /** seconds left of its casting pose */
  cast?: number;
  trailClock?: number;
  pattern: BossPattern;
  /** attacks so far (picks the next pattern) */
  cycle: number;
  attackTimer: number;
  volley: number;
  /** where it aims, and the lane a wall leaves open: set at each telegraph */
  targetX?: number;
  targetY?: number;
  safeLane?: number;
  /** 원근: the middle of the first wall's gap */
  gapX?: number;
  /** 낙석: its first line comes from the left */
  rockfallFromLeft?: boolean;
  /** 원근: a fan's second throw, waiting */
  lateFan?: { wait: number; gap: number; step: number };
  /** below 45% health */
  enraged?: boolean;
}
/** anything in the enemy list */
export type Foe = Enemy | Boss;
/** the boss, alive (a type guard: `G.enemies.find(liveBoss)` is a Boss) */
export const liveBoss = (e: Foe): e is Boss => !!e.boss && !e.dead;

// ---- things that come at the hero and things to pick up (2026-12-04, docs/archive/refactor-audit.md 1단계: they were any[])

interface HazardBase {
  x: number;
  y: number;
  /** its radius (its face at the hero's depth comes from it, systems/plane.ts hazardFace) */
  r: number;
  vy: number;
  vx?: number;
  /** seconds of warning left before it moves (0: moving) */
  warn: number;
  dead?: boolean;
  grazed?: boolean;
}
/** a 운석: falls straight after its warning (entities/enemies.ts meteor, systems/shower.ts) */
export interface Meteor extends HazardBase {
  kind: 'meteor';
}
/** a stone the boss calls down (안식의 모르나's 낙석, entities/boss-patterns/rockfall.ts): falls as a 운석 does, at its
 *  own pace (not with the rows) */
export interface Boulder extends HazardBase {
  kind: 'boulder';
}
/** a 죽창 (to be removed) */
export interface Spear extends HazardBase {
  kind: 'spear';
  skin: string;
}
/** a boss orb (원근, entities/boss.ts) */
export interface Orb extends HazardBase {
  kind: 'orb';
  vx: number;
  color: string;
}
/** a boss bullet (탑뷰, entities/boss.ts) */
export interface Bullet extends HazardBase {
  kind: 'bullet';
  vx: number;
  color: string;
}
export type Hazard = Meteor | Boulder | Spear | Orb | Bullet;
export type HazardKind = Hazard['kind'];

export type PickupKind = 'coin' | 'hyper' | 'magnet' | 'double' | 'dual';
/** 골드 or an item lying in the field (entities/pickups.ts) */
export interface Pickup {
  kind: PickupKind;
  x: number;
  y: number;
  r: number;
  /** seconds before it goes */
  life: number;
  /** its bob (drawing) */
  phase: number;
  vx: number;
  vy: number;
  /** seconds an item hangs at the top of its pop */
  hang: number;
  /** caught by the magnet (app/loop.ts magnetPull) */
  pull?: number;
  dead?: boolean;
}

/** a point in 조준전's world: across, up, and deep (from the camera; systems/aim.ts) */
export interface AimPoint {
  x: number;
  h: number;
  z: number;
}
/** a bat of a 조준전 formation, its 정예 or one the boss called */
export interface AimFoe extends AimPoint {
  hp: number;
  maxHp: number;
  /** its colour row on the bat sheet (0 to 5) and its tier */
  rank: number;
  r: number;
  /** its formation, its place in it, the wave's id, and the seconds since the wave came */
  kind: AimFormation;
  i: number;
  n: number;
  wave: number;
  t: number;
  /** the formation's centre (across, up), the side it leans to, and how fast it comes (units/s) */
  cx: number;
  ch: number;
  dir: number;
  v: number;
  /** seconds of its white flash after a hit */
  flash: number;
  /** a shooter: seconds left before it starts glowing to fire (counted while in range); then the glow's seconds */
  gun?: number;
  glow?: number;
  /** a diver: holding, shaking before it goes, or diving at the hero */
  dive?: 'hold' | 'windup' | 'go';
  diveT?: number;
  /** the 정예: seconds to its next fan */
  champion?: number;
  /** a fodder bat (a 물량 or 벽 wave, data/modes.ts AIM.roles): its touch takes less */
  fodder?: boolean;
  dead?: boolean;
}
/** an enemy shot (one basic shot breaks it) */
export interface AimOrb extends AimPoint {
  vx: number;
  vh: number;
  vz: number;
  r: number;
  damage: number;
  color: string;
  dead?: boolean;
}
/** the hero's shot: from its muzzle toward the aim point, or after the enemy it was aimed at */
export interface AimShot extends AimPoint {
  vx: number;
  vh: number;
  vz: number;
  damage: number;
  /** a 치명타 (its number shows it) */
  crit?: boolean;
  /** what it follows (an enemy, the boss, an enemy shot), if it was aimed at one */
  target?: AimPoint & { dead?: boolean };
  /** a 유도 다발 sword */
  sword?: boolean;
  life: number;
  dead?: boolean;
}
export interface AimBoss extends AimPoint {
  hp: number;
  maxHp: number;
  r: number;
  t: number;
  /** coming in, between attacks, winding up its charge, charging, coming back, stunned (빈틈) */
  action: 'enter' | 'idle' | 'windup' | 'charge' | 'return' | 'exposed';
  timer: number;
  /** its next attack (in AIM_BOSS_CYCLE order), the shots left of a rain, damage taken during the wind-up */
  next: number;
  rain: number;
  rainIn: number;
  taken: number;
  flash: number;
  dead?: boolean;
}
export interface AimState {
  /** the aim point on the screen (px) */
  rx: number;
  ry: number;
  /** the hero's health, and seconds of its hurt glow */
  hp: number;
  maxHp: number;
  hurt: number;
  /** the gauge's trailing part (it falls behind the health) */
  trail: number;
  /** the waves sent, seconds to the next */
  wave: number;
  waveIn: number;
  foes: AimFoe[];
  orbs: AimOrb[];
  shots: AimShot[];
  boss?: AimBoss;
  /** seconds to the next basic shot, and of the muzzle's flash */
  fire: number;
  muzzle: number;
  /** what is under the aim point this step (an enemy, the boss, an enemy shot), if anything */
  lock?: AimPoint & { dead?: boolean };
  /** the 유도 다발's next target index */
  volleyNext: number;
  /** the background's clock (the clouds come by) */
  travel: number;
}
