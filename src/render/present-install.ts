// Fills in the game's presentation port (core/presentation.ts) with the renderer and the HUD (2026-12-04,
// docs/refactor-audit.md 5단계). Loaded first by main.ts.
import { installPresentation } from '../core/presentation';
import { fxRnd } from '../core/math';
import { G } from '../core/context';
import { announce, notify, syncHUD } from '../ui/hud';
import { actionCallout, resetCallout, skillCallout } from './callout';
import { contactFX } from './contact-fx';
import { startCrystalFlight } from './crystal-art';
import { enemyArt } from './enemy-art';
import { burst, impact, label, paintFX, ring } from './fx';
import { pfx, pfxOn } from './pfx';
import type { PfxKind } from './pfx';
import { queueSkillLearn, skillBurst, skillCue } from './skill-animation';
import { enemyFrameIndex } from './util';

installPresentation({
  burst,
  impact,
  label,
  paintFX,
  ring,
  wreck(e, life) {
    const art = enemyArt(e);
    G.wrecks.push({
      image: art.image,
      chest: !!e.chest,
      artSize: art.size,
      x: e.x,
      y: e.y,
      type: e.type,
      size: e.size,
      angle: 0,
      spin: fxRnd(-2, 2),
      life,
      total: life,
      boss: !!e.boss,
      pose: enemyFrameIndex(e),
    });
  },
  contactFX,
  pfx: (kind, x, y, extra) => pfx(kind as PfxKind, x, y, extra),
  pfxOn,
  skillCue,
  skillBurst,
  queueSkillLearn,
  skillCallout,
  resetCallout,
  actionCallout: kind => actionCallout(kind as Parameters<typeof actionCallout>[0]),
  startCrystalFlight,
  syncHUD,
  notify,
  announce,
});
