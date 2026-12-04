import { fxRandom, random } from './rng';

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** gameplay random in [a, b) */
export const rnd = (a: number, b: number) => a + random() * (b - a);
/** cosmetic random in [a, b) — never affects gameplay */
export const fxRnd = (a: number, b: number) => a + fxRandom() * (b - a);
export const fmt = (n: number) => Math.floor(n).toLocaleString('ko-KR');
export function josa(word: string, a: string, b: string) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (c >= 0 && c < 11172 && c % 28 ? a : b);
}
/** word + 으로/로: 로 after a vowel or ㄹ, 으로 after any other final consonant. */
export function josaRo(word: string) {
  const c = word.charCodeAt(word.length - 1) - 0xac00,
    fin = c >= 0 && c < 11172 ? c % 28 : 0;
  return word + (fin && fin !== 8 ? '으로' : '로');
}
