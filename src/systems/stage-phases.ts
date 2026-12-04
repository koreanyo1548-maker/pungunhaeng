// Phases of a stage: flight → warning → boss → clear. Each phase has an optional enter (runs once when the phase
// starts) and update (runs every simulation step while the phase is active). setPhase is the only way to change
// phase, so every transition inside a stage is listed here. Leaving the stage (clear → 결과, a 권능 결정체 → the
// 권능 choice) goes through the run flow in scene-flow.ts.
//
//   flight  rows and hazards spawn (pickups drop from kills); after stageDistance() metres → warning
//   warning field is cleared, boss intro plays for phaseTimer → boss
//   boss    the boss fights; its death (entities/enemies.ts kill) → clear
//   clear   the stage is announced, then the run ends with a victory
import { present } from '../core/presentation';
import { G } from '../core/context';
import { chime } from '../core/audio';
import { josa, rnd } from '../core/math';
import { bossSpawn, createBoss } from '../entities/boss';
import { meteor, spawnRow, spear } from '../entities/enemies';
import { rowGap } from './score';
import { BASELINE } from '../data/baseline';
import { region, stageDistance } from './stage-info';
import { profile } from '../core/profile';
import { STAGES, STAGE_COUNT } from '../data/stages';
import { sceneFlow } from '../core/scene-port';
import { showerOn, updateShower } from './shower';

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
      if (G.state.timeStop > 0) return;
      // a 운석 소나기 at the end of a step (the last one holds the boss warning until rows would come back)
      const atBoss = G.state.distance >= stageDistance(),
        clear = updateShower(dt, atBoss);
      updateFlight(dt);
      if (atBoss && clear) setPhase('warning');
    },
  },
  warning: {
    enter: bossSpawn,
    update: dt => {
      G.state.phaseTimer -= dt;
      if (G.state.phaseTimer <= 0) setPhase('boss');
    },
  },
  boss: {
    enter: createBoss,
  },
  clear: {
    enter: enterClear,
    update: dt => {
      G.state.phaseTimer -= dt;
      if (G.state.phaseTimer <= 0) {
        sceneFlow.done('stage');
        return false;
      }
    },
  },
};

export function setPhase(phase: Phase): void {
  G.state.phase = phase;
  PHASES[phase].enter?.();
}

/** runs the current phase for one step; false if the stage was left */
export function updatePhase(dt: number): boolean {
  return PHASES[G.state.phase as Phase].update?.(dt) !== false;
}

function updateFlight(dt: number) {
  G.state.stageTime += dt;
  // rows come by distance in 무아지경: it runs BASELINE.hyper.speed times faster, so its rows come that much faster
  // and it cuts through as many enemies a metre as running does (its kills score and drop 엽전)
  // no rows and no single 운석 during a 운석 소나기 (systems/shower.ts)
  const shower = showerOn();
  if (!shower) {
    G.state.rowTimer -= dt * (G.state.hyper > 0 ? BASELINE.hyper.speed : 1);
    G.state.meteorTimer -= dt;
  }
  if (!shower && G.state.rowTimer <= 0) {
    spawnRow();
    // BASELINE.rowGap: 1.7 s a row at the start, 1.45 s at the boss
    G.state.rowTimer = rowGap(G.state.distance, stageDistance());
  }
  if (!shower && G.state.hyper <= 0 && G.state.meteorTimer <= 0) {
    // 운석 is an event: a random wait of BASELINE.meteor.every seconds (about 30 on average)
    meteor();
    G.state.meteorTimer = rnd(BASELINE.meteor.every[0], BASELINE.meteor.every[1]);
  }
  const terrain = region().terrain;
  if ((terrain === 'bamboo' || terrain === 'gate') && G.state.hyper <= 0) {
    G.state.spearTimer -= dt;
    if (G.state.spearTimer <= 0) {
      spear();
      const gap = region().spearGap ?? [0.5, 0.85];
      G.state.spearTimer = terrain === 'gate' ? rnd(1, 1.5) : rnd(gap[0], gap[1]);
    }
  }
  if (!shower && terrain === 'cloud' && G.state.rowTimer > 0.5) G.state.rowTimer -= dt * 0.25;
}

/** clear phase: the stage is announced and the field emptied  */
function enterClear() {
  G.state.phaseTimer = 2.4;
  G.hazards = [];
  G.pickups = [];
  G.shots = [];
  G.state.hyper = 0;
  G.player.inv = 4;
  const next = G.state.stage < STAGE_COUNT ? STAGES[G.state.stage] : null;
  present.announce(
    'S' + G.state.stage + ' 돌파',
    region().boss + ' 처치',
    next && G.state.stage >= profile.stages
      ? `S${G.state.stage + 1} ${josa(next.name, '이', '가')} 열린다`
      : '강호에 이름이 퍼진다',
    region().color,
    2.6,
  );
  chime();
}
