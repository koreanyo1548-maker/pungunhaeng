import { FX } from '../render/fx-state';
import { liveBoss } from '../core/state-types';
import { syncHUD } from '../ui/hud';
import { runSeed } from '../core/rng';
import { G } from '../core/context';
import { hitEnemy, kill } from '../entities/enemies';
import { loadProfile, profile } from '../core/profile';
import { eliteStep } from '../systems/elite';
import { learn, trig } from '../systems/abilities';
import { damagePlayer } from '../entities/player';
import { crystalAt, gainCrystal } from '../systems/crystal';
import { candidates, rollChoices } from '../systems/resonance';
import { referenceScore, rowGap } from '../systems/score';
import { addPickup, pickItem } from '../entities/pickups';
import { go } from '../app/scene-flow';
import { bossHealth, enemyHealth, region, stageDistance } from '../systems/stage-info';
import { shotPower } from '../systems/combat';
import { coinsForKill } from '../systems/hero-effects';
import { HERO_BODY, HERO_OUTLINE, enemyFace, hazardFace } from '../systems/plane';
import type { Foe, Hazard } from '../core/state-types';
import { ORB_R } from '../entities/boss';
import { ROCKFALL } from '../entities/boss-patterns/rockfall';
import { HAZARD_KINDS } from '../data/hazard-kinds';
import { STAGES } from '../data/stages';
import { BASELINE } from '../data/baseline';
import { descentFactor } from '../systems/ladder';
import { HEROES } from '../data/heroes';

if (location.hash.includes('debug'))
  window.__g = {
    /** the heroes' data (tests try a 필살기 no hero in play has, e.g. 타임 스톱) */
    get heroes() {
      return HEROES;
    },
    get state() {
      return G.state;
    },
    get player() {
      return G.player;
    },
    get mode() {
      return G.mode;
    },
    get seed() {
      return runSeed;
    },
    get scene() {
      return G.scene;
    },
    /** start recording every scene entered (read back with sceneLog) */
    traceScenes() {
      G.sceneLog = [];
    },
    get sceneLog() {
      return G.sceneLog;
    },
    get enemies() {
      return G.enemies;
    },
    get hazards() {
      return G.hazards;
    },
    /** how far the floor has moved (render/perspective.ts lays 골드 on it in the perspective view) */
    /** 원근 face sizes (systems/plane.ts) for the boss orb check: an orb's face, a 낙석 stone's, the hero's body and
     *  outline */
    faces(r = ORB_R) {
      return {
        orb: hazardFace({ kind: 'orb', r }),
        boulder: hazardFace({ kind: 'boulder', r: ROCKFALL.r }),
        heroBody: HERO_BODY,
        heroOutline: HERO_OUTLINE,
      };
    },
    /** half widths at which an enemy's or a hazard's body touches the hero's body (systems/plane.ts), for the balance
     *  bot (tests/sim/balance.mjs) */
    touchWidth(thing: Foe | Hazard, hazard = false) {
      return (hazard ? hazardFace(thing as Hazard) : enemyFace(thing as Foe)).body + HERO_BODY;
    },
    /** how fast a hazard falls now (px/s): 운석 with the rows (systems/hazard-contacts.ts) */
    fallSpeed(h: Hazard) {
      return h.vy * (HAZARD_KINDS[h.kind].withDescent ? descentFactor() : 1);
    },
    /** the stage and baseline numbers, live, for the balance bot to try other values (tests/sim/balance.mjs --set) */
    get data() {
      return { STAGES, BASELINE };
    },
    get scroll() {
      return G.scroll;
    },
    get pickups() {
      return G.pickups;
    },
    /** the floating score and combat labels on screen */
    get labels() {
      return FX.labels;
    },
    /** drop a pickup ('coin', 'hyper', 'magnet', 'double') at (x, y), as a kill would */
    addPickup,
    pickItem,
    /** kill an enemy as a hit would (score, drops) */
    kill,
    /** hit an enemy for this damage, as a shot would (critical hits apply) */
    hitEnemy,
    /** 골드 the next kill drops (traits and factors; it carries the fraction) */
    coinsForKill,
    /** the row gap (seconds) at a distance into a stage of a length (systems/score.ts) */
    rowGap,
    /** the distance the k-th 권능 결정체 (0-based) comes at */
    crystalAt,
    /** learn a 권능, or raise one held a level (systems/abilities.ts) */
    learn,
    /** what a 권능 choice could give now, and the offers of one (gameplay random) */
    candidates,
    rollChoices,
    /** fire the skills bound to a trigger, as combat would (tests count what they shoot) */
    trig,
    get shots() {
      return G.shots;
    },
    /** the saved profile (meta progression); loadProfile replaces it, for tests */
    get profile() {
      return profile;
    },
    loadProfile,
    /** the tier step a 정예 적 comes in for these rolls (systems/elite.ts) */
    eliteStep,
    /** run the rest of the stage's distance at once (the boss comes next step) */
    skipFlight() {
      // no 운석 소나기 on the way (the boss comes next step)
      G.state.showerSteps = [1, 2, 3, 4, 5, 6];
      G.state.shower = undefined;
      G.state.distance = Math.max(G.state.distance, stageDistance());
    },
    /** take a 권능 결정체 now, as killing its enemy would (the 권능 choice opens at the end of the next step) */
    crystal() {
      gainCrystal(G.player!);
    },
    /** open a 권능 choice now */
    resonate() {
      go('resonance');
    },
    /** metres to the boss on this stage */
    get stageDistance() {
      return stageDistance();
    },
    /** attack, tier health (tiers 1 to 6) and the boss's health (docs/archive/balance-baseline.md) */
    get stats() {
      return { attack: shotPower(), tiers: [1, 2, 3, 4, 5, 6].map(enemyHealth), boss: bossHealth() };
    },
    /** a stage's 기준 점수 (systems/score.ts) */
    referenceScore,
    killBoss() {
      const b = G.enemies.find(liveBoss);
      if (b) {
        b.action = 'recover';
        hitEnemy(b, 1e7);
      }
    },
    god() {
      for (const health of Object.values(G.state.heroHealth)) {
        health.fallen = false;
        health.maxHp = health.hp = 99;
      }
    },
    /** one hit on the hero, as an enemy's touch (the 보스전 무피격 star counts it in the boss fight) */
    hurt() {
      if (!G.player) return;
      G.player.inv = 0;
      damagePlayer();
    },
    /** fell the hero, as a lethal hit would (the run ends) */
    fell() {
      G.player.inv = 0;
      G.state.hyper = 0;
      G.player.hp = 1;
      damagePlayer();
    },
  };
