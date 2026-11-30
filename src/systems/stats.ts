// What the run did, counted for the measurements and the tests (G.state.stats): 스침, 좌우 전환, 근접 처치, 한 줄 전멸,
// the longest 연속 처치, 엽전 and kills. (It used to drive the 공명의 조짐, removed for the 권능 결정체.)
import { on } from '../core/events';
import { G } from '../core/context';

export function recordStat(type: string, amount = 1) {
  if (!G.state || G.mode !== 'play') return;
  G.state.stats ??= {};
  G.state.stats[type] =
    type === 'combo' ? Math.max(G.state.stats[type] || 0, G.state.combo) : (G.state.stats[type] || 0) + amount;
}

export function registerStatListeners() {
  on('graze', () => recordStat('graze'));
  on('zigzag', () => recordStat('step'));
  on('rowClear', () => recordStat('rowClear'));
  on('nearKill', () => recordStat('nearKill'));
  on('kill', () => recordStat('combo'));
  on('coin', ({ n }) => recordStat('coins', n));
}
