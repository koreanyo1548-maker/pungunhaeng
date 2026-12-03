import type { Meta, HeroId } from '../data/meta';
import type { SkillId } from '../data/skills';
/** a 권능 held in a run (data/skills.ts) */
export interface SkillInstance {
  id: SkillId;
  /** 1 to SKILL_LEVEL_MAX */
  level: number;
  ready?: number;
  flash?: number;
  /** 어검진: seconds fought since it was learned (systems/skill-state.ts EOGEOM_CYCLE) */
  clock?: number;
  /** 그림자 분신: the game time its clones go away */
  until?: number;
  /** 어검진: the swords' angle */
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
  /** seconds left of the 자석 item: 엽전 are pulled in (BASELINE.magnet) */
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
  stage: number;
  stageTime: number;
  phase: string;
  phaseTimer: number;
  rowTimer: number;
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
  critLabel?: number;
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
  hits?: Set<Enemy>;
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
  /** a 보물상자: bursts into 엽전 */
  chest?: boolean;
  rock?: boolean;
  color?: string;
  row?: number;
  weak?: boolean;
  shape?: number[];
  boss?: boolean;
  action?: string;
  timer?: number;
  cast?: number;
  recoil?: number;
  enraged?: boolean;
  trailClock?: number;
  pattern?: string;
  cycle?: number;
  attackTimer?: number;
  volley?: number;
  targetX?: number;
  targetY?: number;
  safeLane?: number;
  /** 원근: the middle of the first wall's gap (entities/boss.ts) */
  gapX?: number;
  /** 원근 boss: a fan's second throw, waiting (entities/boss.ts) */
  lateFan?: { wait: number; gap: number; step: number };
  orbHit?: number;
  grazed?: boolean;
  lastImpact?: number;
  /** a 정예 적 (systems/elite.ts): every hit takes 1 */
  elite?: boolean;
  /** it carries a 권능 결정체 (systems/crystal.ts): killing it gives the crystal */
  crystal?: boolean;
}
