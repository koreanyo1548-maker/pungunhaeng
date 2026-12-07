# pixelfx (vendored)

Pinned copy of https://github.com/patch-gg/pixelfx at commit `a841596` (v0.3.0, 2026-10-31), MIT.
See `LICENSE` and `NOTICE.md`. Only `src/core` and the effects listed in `effects.js` (plus their
category `_lib.js`) are copied. Files are unmodified except `core/painter.js`, where `glow`, `glowLine` and
`glowRing` clip their loops to the frame (and `glow` inlines `add`); marked `[pungunhaeng patch]`, same output. The gallery and its Patch Pixel font are not included.

2026-12-07: `explosions/small-explosion`, `explosions/cartoon-pow`, `explosions/implosion`, `spawn/poof` (+ `spawn/_lib.js`),
`impacts/blunt-hit` and `shadow/dark-explosion` (+ `shadow/_lib.js`) were copied unmodified from commit `5294518`
(2026-11-12), whose `src/core` and shared `_lib.js` files are the same as `a841596`'s.

To add an effect: copy `src/fx/<category>/<name>.js` (and that category's `_lib.js` if missing) from the same
commit, then register it in `effects.js`. Used by `src/render/pfx.ts` (one-shot effects) and `src/render/glows.ts`
(looping glows rendered to frames once: `fire/fireball`, `projectiles/laser-bolt`, `holy/sunburst`).
