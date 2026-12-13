// Fills in the game's presentation port (core/presentation.ts) with the renderer and the HUD (2026-12-04,
// docs/archive/refactor-audit.md 5단계). Loaded first by main.ts.
import { playMoment } from '../fx/runner';
import { FX } from './fx-state';
import { installPresentation } from '../core/presentation';
import { fxRnd } from '../core/math';
import { G } from '../core/context';
import { announce, notify, syncHUD } from '../ui/hud';
import { actionCallout, resetCallout, skillCallout } from './callout';
import { contactFX } from './contact-fx';
import { startCrystalFlight } from './crystal-art';
import { enemyArt } from './enemy-art';
import { bossIntroStarted, clearSpectacle, cutinSpectacle, hurtSpectacle } from './spectacle';
import { burst, impact, label, paintFX, ring } from './fx';
import { pfx, pfxOn } from './pfx';
import type { PfxKind } from './pfx';
import { queueSkillLearn, skillBurst, skillCue } from './skill-animation';
import { enemyFrameIndex } from './util';
import { addDamage } from './damage-numbers';

installPresentation({
  burst,
  impact,
  label(text, x, y, color, size, delay) {
    label(text, x, y, color, size);
    if (delay !== undefined) FX.labels[FX.labels.length - 1].delay = delay;
  },
  damage: (key, x, y, amount, crit, screen = false) => addDamage(key, x, y, amount, crit, screen),
  paintFX,
  ring,
  wreck(e, life) {
    const art = enemyArt(e);
    FX.wrecks.push({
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
  particle: p => FX.particles.push(p),
  afterimage(a) {
    FX.afterimages.push({ ...a, total: a.life });
    if (FX.afterimages.length > 8) FX.afterimages.splice(0, FX.afterimages.length - 8);
  },
  footprint: f => FX.footprints.push({ ...f, total: f.life }),
  strike: s => FX.strikes.push({ ...s, total: s.life }),
  ageStrikes(dt) {
    for (const s of FX.strikes) s.life -= dt;
    FX.strikes = FX.strikes.filter(s => s.life > 0);
  },
  bossTrail: t => FX.bossTrails.push({ ...t, total: t.life }),
  bossIntro(i) {
    FX.bossIntro = { ...i, total: i.life };
    bossIntroStarted();
  },
  finisher: (x, y) => (FX.finisher = { x, y, life: 1.25, total: 1.25 }),
  hurt: hurtSpectacle,
  cutin: cutinSpectacle,
  stageClear: clearSpectacle,
  moment: playMoment,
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
