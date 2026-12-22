# Bricks World Mobil

The building screen of Bricks World for phones held sideways (landscape, touch). A separate project from the desktop game; plain HTML, CSS and
JavaScript with three.js, no build step. Open `index.html` over http (for example `python3 -m http.server` in this folder).

## Files
- `index.html`, `mobil.css`, `mobil.js`: the screen. `mobil-logic.js`: saves, the box, undo, where a brick rests, the camera (no page needed).
  `mobil-i18n.js`: the texts only this version has, in Turkish and English. `manifest.webmanifest`, `icons/`: for the home screen.
- `shared/`, `vendor/`, `img/`: copies from the desktop project. **Never edit them.** `sh sync.sh [desktop folder]` copies them again; a set added
  to the desktop game then appears here by itself, empty in old saves.
- The save is in localStorage under `bricksworld.mobil.v1`; the desktop game's save is never read or written.

## Tests
`node test/run.js` tests the logic. The touch scripts drive the real page with Playwright and real touch input; run them from a folder where
`playwright` can be found: `node test/build.js boat`, `node test/build.js car`, `node test/build.js gatehouse 18`, `node test/play.js`, `node test/layout.js`,
`node test/perf.js`, `node test/film.js`. Pictures go to `test/out/`.
