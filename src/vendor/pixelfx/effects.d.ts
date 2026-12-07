export type PixelEffectId =
  | 'impacts/hit-spark'
  | 'impacts/crit-hit'
  | 'impacts/parry'
  | 'impacts/shield-block'
  | 'holy/feather-burst'
  | 'pickups/collect-burst'
  | 'arcane/mana-burst'
  | 'explosions/plasma-explosion'
  | 'fire/fireball'
  | 'projectiles/laser-bolt'
  | 'holy/sunburst'
  | 'explosions/small-explosion'
  | 'explosions/cartoon-pow'
  | 'explosions/implosion'
  | 'spawn/poof'
  | 'impacts/blunt-hit'
  | 'shadow/dark-explosion';
export interface PixelEffectModule {
  meta: { size: [number, number]; origin: [number, number]; duration: number; loop?: boolean; fps?: number };
}
export const EFFECTS: Record<PixelEffectId, PixelEffectModule>;
