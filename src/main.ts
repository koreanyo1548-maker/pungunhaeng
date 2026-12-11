// (first: the game's presentation port, core/presentation.ts)
import './render/present-install';
// (and the scene flow, which fills in core/scene-port.ts)
import './app/scene-flow';
import './styles/base.css';
import './styles/title.css';
import './styles/hud.css';
import './styles/actives.css';
import './styles/panels.css';
import './styles/choice.css';
import './styles/mobile-game.css';
import './styles/encounter.css';
import './styles/concept.css';
import './styles/lobby-art.css';
import './styles/hero-screen.css';
import './styles/spectacle.css';
import './styles/ui-kit.css';
import './styles/aim.css';
import './ui/settings';
import './ui/input';
import './scenes/shop';
import './scenes/roster';
// (scenes/cards.ts, the 인연 screen, is not loaded while 인연 are not used: 2026-11, 공명 replaced them)
import './debug/debug';
import { load } from './core/assets';
import { registerStatListeners } from './systems/stats';
import { registerAbilityListeners } from './systems/abilities';
import { frame } from './app/loop';

// order matters: the stats count an event before the 권능 react to it
registerStatListeners();
registerAbilityListeners();
load();
requestAnimationFrame(frame);
// the effect studio (docs/fx-studio-plan.md): `#fx` in the address
if (/[#&]fx(&|$)/.test(location.hash)) void import('./fx-studio/studio');
