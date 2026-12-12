// The run in play, for code that only runs during one (2026-12-04, docs/archive/refactor-audit.md 7단계).
// G.state and G.player stay "maybe undefined" in core/context.ts: they are, before the first run (title, loading).
// Code that runs only while a run goes — the rules, the field's drawing, the in-run HUD — reads them through these,
// which say so in one place; code that can run before a run (the lobby, the title's drawing) checks `G.state?.`.
// They return the same objects as G.state and G.player (nothing is copied or checked at run time).
import { G } from './context';
import type { Player, RunState } from './state-types';

/** the run in play (G.state) */
export const run = (): RunState => G.state as RunState;
/** the hero in play (G.player) */
export const runHero = (): Player => G.player as Player;
