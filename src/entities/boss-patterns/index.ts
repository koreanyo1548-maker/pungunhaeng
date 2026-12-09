import type { BossPattern } from '../../core/state-types';
import type { BossPatternDef } from './types';
import { DIVE } from './dive';
import { FAN } from './fan';
import { LANES } from './lanes';
import { ROCKFALL_PATTERN } from './rockfall';

export type { BossPatternDef } from './types';

/** every boss attack by its id (data/stages.ts lists which a stage's boss uses, in order) */
export const BOSS_PATTERNS: Record<BossPattern, BossPatternDef> = {
  fan: FAN,
  lanes: LANES,
  dive: DIVE,
  rockfall: ROCKFALL_PATTERN,
};
