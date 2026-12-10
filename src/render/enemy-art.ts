import type { Foe } from '../core/state-types';
import { G } from '../core/context';
import { propArt, rockHitArt } from '../core/assets';
import { reduced } from '../core/dom';
import { enemyFrameIndex } from './util';
import { skyStage } from '../systems/stage-info';
import { RANKS } from '../data/enemies';
import { battleChestArt } from '../core/battle-item-art';
import { tinted } from './placeholder-art';
import { batFrames, batWhites, BAT_DRAW_SIZE, BAT_WING_FPS } from '../core/slime-battle-art';
import { eliteFrames, eliteWhites, ELITE_WING_FPS } from '../core/elite-enemy-art';

/** Share the exact art between alive, hit and defeated enemies. */
export function enemyArt(e: Foe) {
  // (균열's 정예 wears the 정예 적's art; 균열's enemies are drawn `look` times a stage's, systems/rift.ts)
  const look = e.boss ? 1 : (e.look ?? 1);
  if ((e.elite || (!e.boss && e.champion)) && eliteFrames.length) {
    const pose = reduced ? 0 : Math.floor(G.time * ELITE_WING_FPS + (e.phase || 0)) % eliteFrames.length;
    return { image: eliteFrames[pose], white: eliteWhites[pose], size: BAT_DRAW_SIZE * look };
  }
  if (e.chest) return { ...battleChestArt(), size: e.size };
  if (e.rock) {
    const index = e.baseX < 240 ? 0 : 1;
    return { image: propArt[index], white: rockHitArt[index], size: (e.r + 6) * 2 };
  }
  if (!e.boss && !e.elite && batFrames[e.rank]) {
    const pose = reduced ? 0 : Math.floor(G.time * BAT_WING_FPS + (e.phase || 0)) % 4;
    return { image: batFrames[e.rank][pose], white: batWhites[e.rank][pose], size: BAT_DRAW_SIZE * look };
  }
  if (skyStage() && !e.boss) {
    const rank = Math.min(2, e.rank);
    const pose = reduced ? 0 : Math.floor(G.time * 5 + (e.phase || 0)) % 4,
      image = G.skyEnemyFrames?.[rank]?.[pose] || G.skyEnemyFrames?.[rank]?.[0],
      // sky tiers above 3 share tier 3's art: tiers 5 and 6 are tinted
      tint = RANKS[e.rank]?.tint;
    return {
      image: tint && image ? tinted(image, tint, 0.42) : image,
      white: G.skyEnemyWhites?.[rank]?.[pose],
      size: e.size,
    };
  }
  const pose = enemyFrameIndex(e),
    image = G.enemyFrames[e.type]?.[pose] || G.sprite[e.type],
    // tiers 5 and 6 reuse tier 4's art, tinted, until their own art comes (docs/codex-art-handoff.md)
    tint = RANKS[e.rank]?.tint;
  return {
    image: tint && image ? tinted(image, tint, 0.42) : image,
    white: G.enemyWhites[e.type]?.[pose],
    size: e.size,
  };
}
