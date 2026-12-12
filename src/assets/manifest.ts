import combatProjectiles from './images/combat-projectiles.webp';
import simma from './images/simma.webp';
import skyMotion from './images/sky-enemies-motion.webp';
// Generated lossless WebP atlases, imported so Vite can hash them (dist/) or inline them (dist-single/).
import portraits from './images/portraits.webp';
import props from './images/props.webp';
import projectile from './images/projectile.webp';
import impact from './images/impact.webp';
import utility from './images/utility.webp';
import heroFly from './images/hero-fly.webp';
import skillIcons from './images/skill-icons.webp';
import mobs from './images/mobs.webp';
import bosses from './images/bosses.webp';

export const IMG: Record<string, string> = {
  'sky-enemies-motion': skyMotion,
  portraits: portraits,
  props: props,
  projectile: projectile,
  impact: impact,
  utility: utility,
  'hero-fly': heroFly,
  'skill-icons': skillIcons,
  mobs: mobs,
  bosses: bosses,
  simma: simma,
  'combat-projectiles': combatProjectiles,
};

// Explicit active roster assets: archived characters and cast sheets must not enter the build via eager glob.
// Add a sheet here when making another hero playable.
import pungunPortrait from './images/characters/pungun-portrait.webp';
import venatiaPortrait from './images/characters/venatia-portrait.webp';
import venatiaHover from './images/characters/venatia-hover.webp';
import venatiaShot from './images/characters/venatia-shot.webp';
import rosaliaPortrait from './images/characters/rosalia-portrait.webp';
import rosaliaHover from './images/characters/rosalia-hover.webp';
import rosaliaShot from './images/characters/rosalia-shot.webp';
import yeoncheongPortrait from './images/characters/yeoncheong-portrait.webp';
import yeoncheongHover from './images/characters/yeoncheong-hover.webp';
import yeoncheongShot from './images/characters/yeoncheong-shot.webp';
import heroHover from './images/slime-battle/hero-hover.webp';
import heroinePortraits from './images/heroines/portraits.webp';
import heroineRunA from './images/heroines/run-a.webp';
import heroineRunB from './images/heroines/run-b.webp';
import yeoncheongSkill from './images/heroines/skill-yeoncheong.webp';
import cheongwanSkill from './images/heroines/skill-cheongwan.webp';
import ayeongSkill from './images/heroines/skill-ayeong.webp';

Object.assign(IMG, {
  'characters/pungun-portrait': pungunPortrait,
  'characters/venatia-portrait': venatiaPortrait,
  'characters/venatia-hover': venatiaHover,
  'characters/venatia-shot': venatiaShot,
  'characters/rosalia-portrait': rosaliaPortrait,
  'characters/rosalia-hover': rosaliaHover,
  'characters/rosalia-shot': rosaliaShot,
  'characters/yeoncheong-portrait': yeoncheongPortrait,
  'characters/yeoncheong-hover': yeoncheongHover,
  'characters/yeoncheong-shot': yeoncheongShot,
  'slime-battle/hero-hover': heroHover,
  'heroines/portraits': heroinePortraits,
  'heroines/run-a': heroineRunA,
  'heroines/run-b': heroineRunB,
  'heroines/skill-yeoncheong': yeoncheongSkill,
  'heroines/skill-cheongwan': cheongwanSkill,
  'heroines/skill-ayeong': ayeongSkill,
});
