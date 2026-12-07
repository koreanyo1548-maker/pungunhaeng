// Every effect script, by id (one file each in this folder). A new effect: its file, a line here, and its numbers
// in ../presets/<id>.json.
import type { FxDef } from '../types';
import { KILL_LEGACY } from './kill-legacy';
import { KILL_POP } from './kill-pop';
import { KILL_PIXELFX } from './kill-pixelfx';
import { KILL_BLAST } from './kill-blast';

export const FX_EFFECTS: Record<string, FxDef> = {
  [KILL_LEGACY.id]: KILL_LEGACY,
  [KILL_POP.id]: KILL_POP,
  [KILL_PIXELFX.id]: KILL_PIXELFX,
  [KILL_BLAST.id]: KILL_BLAST,
};
