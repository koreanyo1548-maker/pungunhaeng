// What the 권능 that stay on the hero look like (systems/abilities.ts): the swords of 어검진 circling the hero, and
// the clones of 그림자 분신 while it is on. Display only: nothing here changes the game. In the perspective view each
// is drawn at its own projected place (render/perspective.ts), so it stands where it shoots or cuts.
// (2026-11: the entry skills drawn here before — their timer ring, 학의 장막, 정심반사 — went with the party.)
import { G } from '../core/context';
import { reduced } from '../core/dom';
import { swordPositions } from '../data/skills';
import { heroPose } from '../entities/player';
import { cloneOffsets } from '../systems/hero-effects';
import { eogeomOn } from '../systems/skill-state';
import { atWorld } from './perspective';
import { drawHeroSprite } from './actors';
import { drawSkillFrame } from './skill-animation';

export function drawHeroEffect() {
  if (!G.state || G.player.hp <= 0) return;
  const x = G.player.x,
    y = G.player.y;
  // each clone and sword is drawn at its own place (where its shots start and where it cuts), as large as the hero
  for (const dx of cloneOffsets())
    atWorld(x + dx, y, () => drawHeroSprite(heroPose(), x + dx, y, G.player.tilt, 0.38, true), 'hero');
  const swords = G.state.skills.find(s => s.id === 'eogeom');
  // (each sword where it cuts: not squashed onto the floor, so what is seen is what is hit)
  if (swords && eogeomOn())
    for (const p of swordPositions(swords.level, swords.angle ?? 0)) {
      const py = p.y;
      atWorld(
        p.x,
        py,
        () =>
          drawSkillFrame(
            'hoeseon',
            reduced ? 2 : [1, 2, 3, 2][Math.floor(G.time * 8) % 4],
            p.x,
            py,
            48,
            0.9,
            p.a + Math.PI,
          ),
        'hero',
      );
    }
}
