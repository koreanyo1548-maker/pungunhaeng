// Which effect, and which 안 of it, the game plays at each moment. Written by the effect studio when an effect is
// confirmed (`npm run fx -- confirm <effect> <variant>`); keep the marked block as it is.
import type { FxMoment } from './types';

// fx-registry:start
export const FX_REGISTRY: Record<FxMoment, { effect: string; variant: string }> = {
  kill: { effect: 'kill-blast', variant: 'C' },
  eliteKill: { effect: 'kill-blast', variant: 'B' },
};
// fx-registry:end
