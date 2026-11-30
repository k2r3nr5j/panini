# eSpeak NG (vendored)

`espeak-ng.js` and the WebAssembly binary come from the npm package
[espeak-ng 1.0.2](https://www.npmjs.com/package/espeak-ng) (an Emscripten build of
[eSpeak NG](https://github.com/espeak-ng/espeak-ng)), licensed GPL-3.0-or-later; see `LICENSE`.

The 18.5 MB `espeak-ng.wasm` is stored split into `espeak-ng.part1.wasm` and `espeak-ng.part2.wasm` (each under
15 MB, the per-file limit of the artifact host). Panini fetches both and joins them before compiling.
To rebuild the original: `cat espeak-ng.part1.wasm espeak-ng.part2.wasm > espeak-ng.wasm`.
