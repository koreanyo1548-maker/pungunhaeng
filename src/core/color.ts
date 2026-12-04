// Pure colour helpers (2026-12-04: ramp moved here from render/pfx.ts so rules can build palettes without the
// renderer).

/** A dark-to-white ramp around one color, the shape pixelfx palettes take. */
export function ramp(color: string): string[] {
  const hex = color.replace('#', '');
  const k = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  const ink = [8, 6, 12],
    white = [255, 255, 255];
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
  const out = (a: number[]) => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  return [
    mix(ink, k, 0.18),
    mix(ink, k, 0.4),
    mix(ink, k, 0.7),
    k,
    mix(k, white, 0.45),
    mix(k, white, 0.78),
    white,
  ].map(out);
}
