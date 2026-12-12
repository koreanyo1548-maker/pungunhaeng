// Phases of a stage: flight → warning → boss → clear. Each phase has an optional enter (runs once when the phase
// starts) and update (runs every simulation step while the phase is active). setPhase is the only way to change
// phase, so every transition inside a stage is listed here. Leaving the stage (clear → 결과, a 권능 결정체 → the
// 권능 choice) goes through the run flow in scene-flow.ts.
//
//   flight  rows and hazards spawn (pickups drop from kills); after stageDistance() metres → warning
//   warning field is cleared, boss intro plays for phaseTimer → boss
//   boss    the boss fights; its death (entities/enemies.ts kill) → clear
//   clear   the stage is announced, then the run ends with a victory
import { run, runHero } from '../core/run';
import { present } from '../core/presentation';
import { G } from '../core/context';
import { chime } from '../core/audio';
import { rnd } from '../core/math';
import { bossSpawn, createBoss } from '../entities/boss';
import { meteor, spawnRow, spear } from '../entities/enemies';
import { rowGap } from './score';
import { BASELINE } from '../data/baseline';
import { region, stageDistance } from './stage-info';
import { profile } from '../core/profile';
import { STAGES, STAGE_COUNT } from '../data/stages';
import { sceneFlow } from '../core/scene-port';
import { showerOn, updateShower } from './shower';
import { raidGap, raidOn, spawnWave } from './raid';
import { riftOn, updateRift } from './rift';

export type Phase = 'flight' | 'warning' | 'boss' | 'clear';

interface PhaseDef {
  enter?: () => void;
  /** return false when the stage was left (the rest of the step is skipped) */
  update?: (dt: number) => boolean | void;
}

const PHASES: Record<Phase, PhaseDef> = {
  flight: {
    update: dt => {
      // 필살기 타임 스톱: no new rows, 운석 or 소나기 while everything stands still
      if (run().timeStop > 0) return;
      // 균열: its waves, in place of the rows, 운석 and 소나기 (systems/rift.ts); its last wave brings the boss
      if (riftOn()) {
        run().stageTime += dt;
        updateRift(dt);
        return;
      }
      // a 운석 소나기 at the end of a step (the last one holds the boss warning until rows would come back)
      const atBoss = run().distance >= stageDistance(),
        clear = updateShower(dt, atBoss);
      updateFlight(dt);
      if (atBoss && clear) setPhase('warning');
    },
  },
  warning: {
    enter: bossSpawn,
    update: dt => {
      run().phaseTimer -= dt;
      if (run().phaseTimer <= 0) setPhase('boss');
    },
  },
  boss: {
    enter: createBoss,
  },
  clear: {
    enter: enterClear,
    update: dt => {
      run().phaseTimer -= dt;
      if (run().phaseTimer <= 0) {
        sceneFlow.done('stage');
        return false;
      }
    },
  },
};

export function setPhase(phase: Phase): void {
  run().phase = phase;
  PHASES[phase].enter?.();
}

/** runs the current phase for one step; false if the stage was left */
export function updatePhase(dt: number): boolean {
  return PHASES[run().phase as Phase].update?.(dt) !== false;
}

function updateFlight(dt: number) {
  run().stageTime += dt;
  // rows come by distance in 각성: it runs BASELINE.hyper.speed times faster, so its rows come that much faster
  // and it cuts through as many enemies a metre as running does (its kills score and drop 골드)
  // no rows and no single 운석 during a 운석 소나기 (systems/shower.ts)
  const shower = showerOn();
  if (!shower) {
    run().rowTimer -= dt * (run().hyper > 0 ? BASELINE.hyper.speed : 1);
    run().meteorTimer -= dt;
  }
  if (!shower && run().rowTimer <= 0) {
    // 요격전: the row comes as a formation (systems/raid.ts)
    if (raidOn()) spawnWave();
    else spawnRow();
    // BASELINE.rowGap: 1.7 s a row at the start, 1.45 s at the boss; 요격전's rhythm widens or narrows it
    run().rowTimer = rowGap(run().distance, stageDistance()) * (raidOn() ? raidGap() : 1);
  }
  if (!shower && run().hyper <= 0 && run().meteorTimer <= 0) {
    // 운석 is an event: a random wait of BASELINE.meteor.every seconds (about 30 on average)
    meteor();
    run().meteorTimer = rnd(BASELINE.meteor.every[0], BASELINE.meteor.every[1]);
  }
  const terrain = region().terrain;
  if ((terrain === 'bamboo' || terrain === 'gate') && run().hyper <= 0) {
    run().spearTimer -= dt;
    if (run().spearTimer <= 0) {
      spear();
      const gap = region().spearGap ?? [0.5, 0.85];
      run().spearTimer = terrain === 'gate' ? rnd(1, 1.5) : rnd(gap[0], gap[1]);
    }
  }
  if (!shower && terrain === 'cloud' && run().rowTimer > 0.5) run().rowTimer -= dt * 0.25;
}

/** clear phase: the stage is announced and the field emptied  */
function enterClear() {
  run().phaseTimer = 2.4;
  G.hazards = [];
  G.pickups = [];
  G.shots = [];
  run().hyper = 0;
  runHero().inv = 4;
  const next = run().stage < STAGE_COUNT ? STAGES[run().stage] : null;
  // (render/spectacle.ts: a white-out at once, light, then 격파 stamped once the blast has been seen)
  present.stageClear({
    boss: region().boss,
    stage: run().stage,
    // (요격전 and 균열 open no stage)
    next:
      next && !raidOn() && !riftOn() && run().stage >= profile.stages ? `S${run().stage + 1} ${next.name} 열림` : '',
    color: region().color,
    total: run().phaseTimer,
  });
  chime();
}
