# eSpeak NG (vendored)

`espeak-ng.js` and the WebAssembly binary come from the npm package
[espeak-ng 1.0.2](https://www.npmjs.com/package/espeak-ng) (an Emscripten build of
[eSpeak NG](https://github.com/espeak-ng/espeak-ng)), licensed GPL-3.0-or-later; see `LICENSE`.

The 18.5 MB `espeak-ng.wasm` is stored split into `espeak-ng.wasm.parta` and `.partb` (each under
15 MB, the per-file limit of the artifact host). Panini fetches both and joins them before compiling.
To rebuild the original: `cat espeak-ng.wasm.parta espeak-ng.wasm.partb > espeak-ng.wasm`.
