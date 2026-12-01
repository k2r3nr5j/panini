// eSpeak NG (vendored WebAssembly build) under Node: spelling to IPA for many words at once.
// Used by the offline tools; the page has its own loader in src/speech.js.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'vendor', 'espeak-ng');
let cached = null;
async function load() {
  if (cached) return cached;
  const mod = await import(path.join(DIR, 'espeak-ng.js'));
  const bytes = Buffer.concat(['part1', 'part2'].map(p => fs.readFileSync(path.join(DIR, `espeak-ng.${p}.wasm`))));
  cached = { ESpeakNG: mod.default, wasm: await WebAssembly.compile(bytes) };
  return cached;
}
// words: array of spellings. Returns raw eSpeak IPA per word ('_' between sounds), in order.
export async function wordsToIpa(words, voice = 'en') {
  const { ESpeakNG, wasm } = await load();
  const out = [];
  for (let i = 0; i < words.length; i += 400) {
    const chunk = words.slice(i, i + 400);
    // one word per clause, so eSpeak writes one line per word
    const text = chunk.map(w => w.replace(/[.,;:!?\n]/g, ' ').trim() || 'x').join('.\n') + '.';
    const m = await ESpeakNG({
      arguments: ['-v', voice, '-q', '--ipa=1', '--phonout', '/p.txt', text],
      instantiateWasm: (imports, ok) => { WebAssembly.instantiate(wasm, imports).then(inst => ok(inst)); return {}; },
      print() {}, printErr() {},
    });
    const lines = m.FS.readFile('/p.txt', { encoding: 'utf8' }).split('\n').map(s => s.trim()).filter(Boolean);
    if (lines.length === chunk.length) { out.push(...lines); continue; }
    // some word split into several clauses or none: redo this chunk one word at a time
    if (chunk.length === 1) { out.push(lines.join(' ')); continue; }
    for (const w of chunk) out.push((await wordsToIpa([w], voice))[0]);
  }
  return out;
}
