// 처치 펑 (2026-12-07): the small-explosion the user picked from the PixelFX gallery ("small-explosion으로 시안 뽑아줘"),
// burst in the air with its smoke tunable ("마지막에 검은 연기가 좀 이상해보이는데 … 양과 크기를 조금 줄이고 아래에서
// 위로 퍼지는 걸 사방으로 퍼지는 식으로"): pixel/air-blast.js, played like the gallery's (kill-pixelfx.ts).
import * as AIR_BLAST from './pixel/air-blast.js';
import type { FxDef } from '../types';
import { playPixel } from './kill-pixelfx';

export const KILL_BLAST: FxDef = {
  id: 'kill-blast',
  title: '처치 펑 (공중 폭발)',
  moment: 'kill',
  seeded: true,
  start(at, p) {
    // every number but how it is played (size on screen, frames, light, length) goes to the module as its option
    const { size, fps, light, maxMs, ...opts } = p;
    void [size, fps, light, maxMs];
    return playPixel(AIR_BLAST, at, p, opts);
  },
};
