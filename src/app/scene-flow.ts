import { run } from '../core/run';
import { applyStartTraits } from '../systems/hero-effects';
import { rollElite } from '../systems/elite';
import { prepareRift, riftOn } from '../systems/rift';
// Run flow as a scene state machine. Every screen of a run is a scene. A scene only reports that it finished
// (done), and this file alone decides what comes next, so changing the order of a run means editing the
// transitions below, not the scenes.
//
//   title (the hero and the stage card, ui/lobby.ts) ─출전→ hero (the lobby's hero is set, no screen) → stage
//   stage: flight → warning → boss → clear (phases, see systems/stage-phases.ts)
//            ├ a 권능 결정체 taken → resonance (choose a 권능) → back to the same stage
//            └ death → result
//   boss beaten → result (victory, the next stage opens)
//
// App-level modes (loading, title, pause) stay in app/flow.ts; G.mode still says what the frame loop runs.
import { G } from '../core/context';
import { resumePlay } from '../scenes/choice';
import { profile, saveProfile } from '../core/profile';
import { lobbyHero } from '../ui/lobby';
import { openResonance } from '../scenes/resonance';
import { beginStage, end } from './flow';

export type { Scene } from '../core/scene-port';
import { installSceneFlow } from '../core/scene-port';
import type { Scene } from '../core/scene-port';

function enter(scene: Scene) {
  G.scene = scene;
  G.sceneLog?.push(scene); // only set by the debug hook, for tests
}

/** Enters a scene. `arg` is scene-specific: whether the result is a victory. */
export function go(scene: Scene, arg?: any): void {
  enter(scene);
  switch (scene) {
    case 'hero': {
      // the hero shown in the lobby (2026-11-30: no 영웅 고르기 screen any more)
      const hero = lobbyHero();
      run().hero = hero;
      profile.formation = [hero];
      saveProfile();
      return done('hero');
    }
    case 'stage':
      resumePlay();
      beginStage();
      return;
    case 'resonance':
      return openResonance();
    case 'result':
      return end(!!arg);
  }
}

/** A scene reports that it finished; the transition is decided here. */
export function done(scene: Scene, outcome?: any): void {
  switch (scene) {
    case 'hero': // the hero is set (run().hero)
      applyStartTraits();
      rollElite();
      if (riftOn()) prepareRift();
      return go('stage');
    case 'resonance': // an interrupt: the stage keeps running where it paused
      enter('stage');
      return resumePlay();
    case 'stage':
      return go('result', true);
  }
}

// the rules ask for scenes through core/scene-port.ts
installSceneFlow({ go, done });
